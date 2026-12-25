import * as Print from 'expo-print';
import { Platform } from 'react-native';
import {
    DbActivityLog,
    DbConditionLog,
    DbTweetLog,
    DbWeeklyGoal,
    ExportOptions,
} from '../types';
import { formatYYYYMMDD, scoreToLevel } from './security';
import { CONDITION_TIMING_KEYS } from '../constants';
import { logger } from './logger';
import { ERROR_CODES } from '../constants/errors';

/**
 * 48スロット（30分単位）のセル描画用情報構造体
 */
type SlotInfo = {
    act: DbActivityLog;
    priority: number;
};

/**
 * 公的様式（JEED）に完全準拠した生活リズム表PDFを生成・印刷プレビューするエンジン
 */
export const generateAndPrintJeedPdf = async (
    options: ExportOptions,
    activities: DbActivityLog[],
    conditions: DbConditionLog[],
    tweets: DbTweetLog[],
    weeklyGoals: DbWeeklyGoal[] = [],
    showActiveGuide: boolean = true,
    activeStartHour: number = 8,
    activeEndHour: number = 17
) => {
    logger.info('PdfEngine', 'HTML/PDF帳票生成処理を開始します', { options });

    try {
        const startMonth = Number(options.startDate.split('-')[1]);
        const guestName = options.guestName?.trim() ? options.guestName.trim() : '　　　　　';
        const guestPart = options.guestName?.trim() ? `${options.guestName.trim()}_` : '';
        const documentTitle = `生活リズム表_${guestPart}${options.startDate}_${options.endDate}`;

        // 対象期間内の週間目標テキストを抽出
        const matchedGoals = weeklyGoals
            .filter((g) => g.week_start_date >= options.startDate || g.week_start_date <= options.endDate)
            .map((g) => g.goal_text.trim())
            .filter(Boolean);
        const uniqueGoals = Array.from(new Set(matchedGoals));
        const goalText = uniqueGoals.length > 0 ? uniqueGoals.join(' / ') : 'どんな時に気分の波があるか把握する。';

        // 開始日から終了日までの日付リストを生成
        const [sy, sm, sd] = options.startDate.split('-').map(Number);
        const [ey, em, ed] = options.endDate.split('-').map(Number);
        const curr = new Date(sy, sm - 1, sd);
        const end = new Date(ey, em - 1, ed);

        const dateList: string[] = [];
        while (curr <= end) {
            dateList.push(formatYYYYMMDD(curr));
            curr.setDate(curr.getDate() + 1);
        }

        const daysOfWeek = ['日', '月', '火', '水', '木', '金', '土'];
        let rowsHtml = '';

        // 各日付ごとのデータ行をループ生成
        for (let i = 0; i < dateList.length; i++) {
            const dStr = dateList[i];
            const dayNum = Number(dStr.split('-')[2]);
            const dObj = new Date(dStr);
            const dayStr = daysOfWeek[dObj.getDay()];
            const isWeekend = dayStr === '土' || dayStr === '日';

            // 1日を48スロット（30分刻み）に分割した仮想タイムライン配列
            const daySlots: (SlotInfo | null)[] = Array(48).fill(null);
            let mainSleepHours = 0;
            let napHours = 0;

            activities.forEach((act) => {
                const st = new Date(act.start_time);
                const et = new Date(act.end_time);
                const sDate = formatYYYYMMDD(st);
                const eDate = formatYYYYMMDD(et);

                let startMinInDay = -1;
                let endMinInDay = -1;

                if (sDate === dStr && eDate === dStr) {
                    startMinInDay = st.getHours() * 60 + st.getMinutes();
                    endMinInDay = et.getHours() * 60 + et.getMinutes();
                } else if (sDate === dStr && eDate !== dStr) {
                    startMinInDay = st.getHours() * 60 + st.getMinutes();
                    endMinInDay = 1440;
                } else if (sDate !== dStr && eDate === dStr) {
                    startMinInDay = 0;
                    endMinInDay = et.getHours() * 60 + et.getMinutes();
                }

                if (startMinInDay !== -1 && endMinInDay !== -1 && endMinInDay > startMinInDay) {
                    const durationH = (endMinInDay - startMinInDay) / 60;
                    if (act.category === '睡眠') {
                        if (act.sleep_type === 'NAP') napHours += durationH;
                        else mainSleepHours += durationH;
                    }

                    const startSlot = Math.floor(startMinInDay / 30);
                    const endSlot = Math.min(47, Math.ceil(endMinInDay / 30) - 1);

                    for (let s = startSlot; s <= endSlot; s++) {
                        const current = daySlots[s];
                        if (!current) {
                            daySlots[s] = { act, priority: durationH };
                        } else {
                            // 競合時は開始時刻が遅いタスク（後勝ち・割り込み）を優先
                            const currentStart = new Date(current.act.start_time).getTime();
                            const newStart = new Date(act.start_time).getTime();
                            if (newStart >= currentStart) {
                                daySlots[s] = { act, priority: durationH };
                            }
                        }
                    }
                }
            });

            // 48スロット描画：ベースは全マス独立描画し、結合が必要なタスクのみ結合する
            let slotsTds = '';
            let sIdx = 0;

            while (sIdx < 48) {
                const slot = daySlots[sIdx];

                // 共通関数：スロット位置に応じた標準罫線・目安線クラスを判定
                const getSlotBorderClasses = (start: number, end: number) => {
                    let cls = '';
                    // 毎正時（偶数スロット末尾）は実線、奇数スロット末尾は点線
                    cls += end % 2 === 1 ? ' hour-right' : ' half-right';
                    // 48列目（一番右端）は太枠
                    if (end === 47) cls += ' block-right';

                    // 活動目安線（8:00開始 = スロット16の左、17:00終了 = スロット33の右）
                    if (showActiveGuide) {
                        if (start === activeStartHour * 2) cls += ' guide-line-start';
                        if (end === activeEndHour * 2 - 1) cls += ' guide-line-end';
                    }
                    return cls;
                };

                // 1. 空白スロット：結合せず1マス（30分）ずつ描画して罫線を完全維持！
                if (!slot) {
                    const borderCls = getSlotBorderClasses(sIdx, sIdx);
                    slotsTds += `<td colspan="1" class="slot-cell empty ${borderCls}"></td>`;
                    sIdx++;
                    continue;
                }

                const cat = slot.act.category;

                // 2. 睡眠スロット：公的ルールに則り結合せず1マスずつ描画して方眼紙を見せる
                if (cat === '睡眠') {
                    const borderCls = getSlotBorderClasses(sIdx, sIdx);
                    slotsTds += `<td colspan="1" class="slot-cell pattern-sleep ${borderCls}"></td>`;
                    sIdx++;
                    continue;
                }

                // 3. その他のタスク（外出、RW、移動、食事など）：同一タスクの連続区間のみ結合
                let runEnd = sIdx;
                while (runEnd + 1 < 48 && daySlots[runEnd + 1]?.act.id === slot.act.id) {
                    runEnd++;
                }

                const colSpan = runEnd - sIdx + 1;
                const borderCls = getSlotBorderClasses(sIdx, runEnd);
                let className = `slot-cell ${borderCls}`;
                let content = '';

                if (cat === '外出') {
                    className += ' pattern-out';
                    content = slot.act.task_name || '外出';
                } else if (cat === 'RW(活動)') {
                    className += ' pattern-rw';
                    content = slot.act.task_name || 'RW';
                } else if (cat === '移動') {
                    className += ' pattern-move';
                    content = slot.act.task_name || '移動';
                } else if (cat === '食事') {
                    className += ' pattern-meal';
                    content = '●';
                } else {
                    className += ' pattern-default';
                    content = slot.act.task_name || '';
                }

                slotsTds += `<td colspan="${colSpan}" class="${className}"><span class="slot-text">${content}</span></td>`;
                sIdx = runEnd + 1;
            }

            // 睡眠計フォーマット計算
            const round1 = (num: number) => Math.round(num * 10) / 10;
            let sleepStr = '-';
            if (mainSleepHours > 0 || napHours > 0) {
                const mStr = mainSleepHours > 0 ? `${round1(mainSleepHours)}` : '0';
                sleepStr = napHours > 0 ? `${mStr}+${round1(napHours)}` : mStr;
            }

            // 疲労度・気分のセル値抽出（枠内は点線、ブロック末尾のみ太枠実線）
            const dayConds = conditions.filter((c) => c.target_date === dStr);
            const getCond = (k: string) => dayConds.find((c) => c.timing_key === k);
            const timings = [
                CONDITION_TIMING_KEYS.WAKE,
                CONDITION_TIMING_KEYS.START,
                CONDITION_TIMING_KEYS.END,
                CONDITION_TIMING_KEYS.SLEEP,
            ];

            const fatigueTds = timings
                .map((k, idx) => {
                    const hit = getCond(k);
                    const borderClass = idx === 3 ? 'block-right' : 'half-right';
                    return `<td class="cond-val ${borderClass}">${hit && hit.fatigue_score != null ? scoreToLevel(hit.fatigue_score) : ''}</td>`;
                })
                .join('');

            const moodTds = timings
                .map((k, idx) => {
                    const hit = getCond(k);
                    const borderClass = idx === 3 ? 'block-right' : 'half-right';
                    return `<td class="cond-val ${borderClass}">${hit && hit.mood_score != null ? 6 - scoreToLevel(hit.mood_score) : ''}</td>`;
                })
                .join('');

            // 備考テキストの生成
            const dayTweets = tweets.filter(
                (t) =>
                    formatYYYYMMDD(new Date(t.posted_at)) === dStr &&
                    t.is_shared_to_sheet &&
                    !options.excludedTweetIds?.includes(t.id)
            );
            const remarksParts: string[] = [];
            dayTweets.forEach((tw) => remarksParts.push(tw.content));
            activities
                .filter((a) => formatYYYYMMDD(new Date(a.start_time)) === dStr && a.comment)
                .forEach((a) => remarksParts.push(`(${a.task_name}: ${a.comment})`));

            const remarksHtml = remarksParts.join(' ');

            rowsHtml += `
        <tr class="data-row">
          <td class="col-day block-left block-right ${isWeekend ? 'weekend' : ''}">${dayNum}</td>
          <td class="col-dow block-right ${isWeekend ? 'weekend' : ''}">${dayStr}</td>
          ${slotsTds}
          <td class="col-sleep-total block-left block-right">${sleepStr}</td>
          ${fatigueTds}
          ${moodTds}
          <td class="col-remarks block-right"><div class="remarks-clip">${remarksHtml}</div></td>
        </tr>
      `;
        }

        // A4横印刷向けHTMLドキュメント
        const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>${startMonth}月 生活リズム表</title>
        <style>
          @page {
            size: A4 landscape;
            margin: 5mm;
          }
          * {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          html, body {
            width: 100%;
            height: 100%;
            margin: 0;
            padding: 0;
            font-family: "Meiryo", "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif;
            color: #000;
            font-size: 8px;
            background-color: #ffffff;
          }

          /* 最上部ヘッダー */
          .sheet-top {
            display: flex;
            align-items: center;
            justify-content: flex-start;
            gap: 16px;
            margin-bottom: 3px;
            padding: 0 2px;
            height: 20px;
          }
          .title { font-size: 13px; font-weight: bold; white-space: nowrap; }
          .name-box { font-size: 9.5px; font-weight: bold; white-space: nowrap; }
          .legend-group { display: flex; align-items: center; gap: 8px; font-size: 8px; }
          .legend-item { display: flex; align-items: center; gap: 2px; }
          .legend-box { width: 13px; height: 9px; border: 1px solid #000; }
          .goal-text { font-size: 8.5px; font-weight: bold; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-left: 6px; }

          table {
            width: 100%;
            border-collapse: collapse;
            table-layout: fixed;
          }
          th, td {
            padding: 0;
            text-align: center;
            vertical-align: middle;
            font-size: 7.5px;
            height: 19px;
            max-height: 19px;
            overflow: hidden;
            border-top: 1px solid #000;
            border-bottom: 1px solid #000;
          }

          /* 罫線ルール体系 */
          /* 1. 太枠（ブロック境界） */
          .block-left { border-left: 2px solid #000 !important; }
          .block-right { border-right: 2px solid #000 !important; }
          .block-top { border-top: 2px solid #000 !important; }
          .block-bottom { border-bottom: 2px solid #000 !important; }

          /* 2. 実線（毎正時・1時間区切り） */
          .hour-right { border-right: 1px solid #000 !important; }

          /* 3. 点線（毎30分区切り ＆ 指数内小区分） */
          .half-right { border-right: 1px dotted #000 !important; }

          /* 4. 活動目安線（8:00開始、17:00終了の赤二重線） */
          .guide-line-start { border-left: 2.5px double #dc2626 !important; }
          .guide-line-end { border-right: 2.5px double #dc2626 !important; }

          /* 表ヘッダーの強調スタイル */
          .header-row th {
            background-color: #ffffff;
            font-size: 7.5px;
            font-weight: bold;
            height: 18px;
            color: #000;
          }
          .hour-th { font-size: 7px; font-weight: normal; }
          .cond-th { font-size: 6.5px; font-weight: bold; line-height: 1.1; }

          /* 列幅比率配分（合計149.5） */
          col.c-day { width: 1.87%; }
          col.c-dow { width: 1.87%; }
          col.c-slot { width: 0.87%; }
          col.c-sleep { width: 3.68%; }
          col.c-cond { width: 3.01%; }
          col.c-remarks { width: 26.76%; }

          .col-remarks { text-align: left; padding: 0 4px; }
          .remarks-clip {
            max-height: 18px;
            font-size: 6.5px;
            line-height: 1.1;
            overflow: hidden;
            display: -webkit-box;
            -webkit-line-clamp: 2;
            -webkit-box-orient: vertical;
            word-break: break-all;
          }
          .weekend { color: #dc2626; font-weight: bold; }

          /* モノクロ印刷用ハッチングパターン */
          .pattern-sleep { background-color: #94a3b8 !important; }
          .pattern-out { background: repeating-linear-gradient(45deg, #475569, #475569 1px, #ffffff 1px, #ffffff 3.5px) !important; }
          .pattern-rw { background: repeating-linear-gradient(90deg, #475569, #475569 1px, #ffffff 1px, #ffffff 3.5px) !important; }
          .pattern-move { background: repeating-linear-gradient(0deg, #475569, #475569 1px, #ffffff 1px, #ffffff 3.5px) !important; }
          .pattern-meal { font-weight: bold; font-size: 8px; }
          .pattern-default { background-color: #f1f5f9 !important; }
          .slot-text { display: inline-block; font-size: 6px; font-weight: bold; background: rgba(255,255,255,0.9); padding: 0 1px; white-space: nowrap; overflow: hidden; max-width: 100%; }
        </style>
      </head>
      <body>
        <!-- 最上部ヘッダー -->
        <div class="sheet-top">
          <span class="title">${startMonth}月 生活リズム表</span>
          <span class="name-box">氏名: ${guestName}</span>
          <div class="legend-group">
            <div class="legend-item"><div class="legend-box pattern-sleep"></div><span>睡眠</span></div>
            <div class="legend-item"><div class="legend-box pattern-out"></div><span>外出</span></div>
            <div class="legend-item"><div class="legend-box pattern-rw"></div><span>RW</span></div>
            <div class="legend-item"><span style="font-size:9px; font-weight:bold;">●</span><span>食事</span></div>
            <div class="legend-item"><div class="legend-box pattern-move"></div><span>移動</span></div>
          </div>
          <div class="goal-text">目標：${goalText}</div>
        </div>

        <!-- 帳票メインテーブル -->
        <table>
          <colgroup>
            <col class="c-day" />
            <col class="c-dow" />
            ${Array.from({ length: 48 }, () => '<col class="c-slot" />').join('')}
            <col class="c-sleep" />
            ${Array.from({ length: 8 }, () => '<col class="c-cond" />').join('')}
            <col class="c-remarks" />
          </colgroup>
          <thead>
            <tr class="header-row block-top">
              <th rowspan="2" class="block-left block-right">日<br>付</th>
              <th rowspan="2" class="block-right">曜<br>日</th>
              <th colspan="48" class="block-left block-right" style="font-size: 8px;">睡眠・外出等の時間</th>
              <th rowspan="2" class="col-sleep-total block-left block-right">睡眠計</th>
              <th colspan="4" class="block-left block-right">疲労指数</th>
              <th colspan="4" class="block-left block-right">気分指数</th>
              <th rowspan="2" class="block-left block-right">備　考</th>
            </tr>
            <tr class="header-row">
              ${Array.from({ length: 24 }, (_, h) => `<th colspan="2" class="hour-th hour-right">${h}</th>`).join('')}
              <th class="cond-th half-right">AM<br>起床時</th><th class="cond-th half-right">RW<br>開始時</th><th class="cond-th half-right">RW<br>終了時</th><th class="cond-th block-right">PM<br>就寝時</th>
              <th class="cond-th half-right">AM<br>起床時</th><th class="cond-th half-right">RW<br>開始時</th><th class="cond-th half-right">RW<br>終了時</th><th class="cond-th block-right">PM<br>就寝時</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
          <tfoot>
            <tr class="header-row block-bottom block-top">
              <th class="block-left block-right"></th>
              <th class="block-right"></th>
              ${Array.from({ length: 24 }, (_, h) => `<th colspan="2" class="hour-th hour-right">${h}</th>`).join('')}
              <th class="col-sleep-total block-left block-right">睡眠計</th>
              <th class="cond-th half-right">AM</th><th class="cond-th half-right"></th><th class="cond-th half-right"></th><th class="cond-th block-right">PM</th>
              <th class="cond-th half-right">AM</th><th class="cond-th half-right"></th><th class="cond-th half-right"></th><th class="cond-th block-right">PM</th>
              <th class="block-right"></th>
            </tr>
          </tfoot>
        </table>
      </body>
      </html>
    `;

        if (Platform.OS === 'web') {
            const printIframe = document.createElement('iframe');
            printIframe.style.position = 'fixed';
            printIframe.style.right = '0';
            printIframe.style.bottom = '0';
            printIframe.style.width = '0';
            printIframe.style.height = '0';
            printIframe.style.border = '0';
            document.body.appendChild(printIframe);

            const frameDoc = printIframe.contentWindow?.document;
            if (frameDoc) {
                frameDoc.open();
                frameDoc.write(html);
                frameDoc.close();
                setTimeout(() => {
                    // ブラウザの「PDFに保存」にファイル名を拾わせるため、親のtitleを一時変更
                    const originalTitle = document.title;
                    document.title = documentTitle;
                    printIframe.contentWindow?.focus();
                    printIframe.contentWindow?.print();
                    document.body.removeChild(printIframe);

                    // 印刷ダイアログ展開後に元に戻す
                    setTimeout(() => {
                        document.title = originalTitle;
                    }, 1000);
                }, 300);
            }
        } else {
            await Print.printAsync({
                html,
                orientation: Print.Orientation.landscape,
            });
        }

        logger.info('PdfEngine', '印刷プレビュー起動を正常に完了しました');
    } catch (error: any) {
        logger.error('PdfEngine', 'PDF生成中にエラーが発生しました', ERROR_CODES.EXP_WORKBOOK_BUILD_FAILED, error);
        throw new Error(`[${ERROR_CODES.EXP_WORKBOOK_BUILD_FAILED}] PDFプレビューの起動に失敗しました`);
    }
};