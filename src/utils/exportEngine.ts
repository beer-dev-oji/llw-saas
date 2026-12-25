// src/utils/exportEngine.ts
import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
// import ExcelJS from 'exceljs';
import { Buffer } from 'buffer';
import { DbActivityLog, DbConditionLog, DbTweetLog, DbWeeklyGoal, ExportOptions } from '../types';
import { scoreToLevel, formatYYYYMMDD } from './security';
import { CONDITION_TIMING_KEYS } from '../constants';
import { logger } from './logger';
import { ERROR_CODES } from '../constants/errors';

export const generateAndExportJeedExcel = async (
    options: ExportOptions,
    activities: DbActivityLog[],
    conditions: DbConditionLog[],
    tweets: DbTweetLog[],
    weeklyGoals: DbWeeklyGoal[] = [],
    showActiveGuide: boolean = true,
    activeStartHour: number = 8,
    activeEndHour: number = 17
) => {
    logger.info('ExportEngine', 'Excel出力処理を開始します', { options });

    // 1. ExcelJS の動的遅延ロード（必要な瞬間だけメモリ展開）
    let ExcelJS: any;
    try {
        const exceljsModule = await import('exceljs');
        // CommonJS / ESModule のエクスポート差異を安全に吸収
        ExcelJS = exceljsModule.default || exceljsModule;
    } catch (loadError: any) {
        logger.error('ExportEngine', 'ExcelJSの動的ロードに失敗しました', ERROR_CODES.EXP_EXCELJS_LOAD_FAILED, loadError);
        throw new Error(`[${ERROR_CODES.EXP_EXCELJS_LOAD_FAILED}] Excel生成モジュールの読み込みに失敗しました`);
    }

    try {
        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'LifeLog Watch SaaS';
        workbook.created = new Date();

        const sheet = workbook.addWorksheet('生活リズム表', {
            pageSetup: {
                orientation: 'landscape',
                paperSize: 9, // A4
                fitToPage: true,
                fitToWidth: 1,
                fitToHeight: 1,
                margins: {
                    left: 0.2, right: 0.2, top: 0.25, bottom: 0.25,
                    header: 0.1, footer: 0.1,
                },
            },
        });

    // -------------------------------------------------------------
    // 1. 全60列の幅設計
    // -------------------------------------------------------------
    sheet.getColumn(1).width = 2.8;  // A: 日付
    sheet.getColumn(2).width = 2.8;  // B: 曜日
    for (let c = 3; c <= 50; c++) {
        sheet.getColumn(c).width = 1.3; // C〜AX: 0〜23時（48列）
    }
    sheet.getColumn(51).width = 5.5; // AY: 睡眠計
    for (let c = 52; c <= 59; c++) {
        sheet.getColumn(c).width = 4.5; // ◀ AZ〜BG: 疲労・気分
    }
    sheet.getColumn(60).width = 40.0; // BH: 備考

    // -------------------------------------------------------------
    // 2. 枠外最上部ヘッダー（Row 1）
    // -------------------------------------------------------------
    const startMonth = Number(options.startDate.split('-')[1]);
    const matchedGoals = weeklyGoals
        .filter((g) => g.week_start_date >= options.startDate || g.week_start_date <= options.endDate)
        .map((g) => g.goal_text.trim())
        .filter(Boolean);
    const uniqueGoals = Array.from(new Set(matchedGoals));
    const goalDisplayText = uniqueGoals.length > 0 ? uniqueGoals.join(' / ') : 'どんな時に気分の波があるか把握する。';

    // A1: タイトル
    sheet.getCell('A1').value = `${startMonth}月 生活リズム表`;
    sheet.getCell('A1').font = { name: 'Meiryo', size: 12, bold: true, color: { argb: 'FF000000' } };

    // O1: 氏名（ご指定のN1へ配置）
    const nameVal = options.guestName?.trim() ? options.guestName.trim() : '　　　　　';
    sheet.getCell('O1').value = `氏名: ${nameVal}`;
    sheet.getCell('O1').font = { name: 'Meiryo', size: 9, bold: true };

    const borderBox = {
        top: { style: 'thin' as const, color: { argb: 'FF000000' } },
        bottom: { style: 'thin' as const, color: { argb: 'FF000000' } },
        left: { style: 'thin' as const, color: { argb: 'FF000000' } },
        right: { style: 'thin' as const, color: { argb: 'FF000000' } },
    };

    // 凡例群（氏名N1の右側からゆったり右へシフト展開）
    // 睡眠 (AD1: アイコン, AE1: テキスト)
    sheet.getCell('AD1').fill = { type: 'pattern', pattern: 'darkGray', fgColor: { argb: 'FF64748B' } };
    sheet.getCell('AD1').border = borderBox;
    sheet.getCell('AE1').value = '睡眠';
    sheet.getCell('AE1').font = { name: 'Meiryo', size: 8 };

    // 外出 (AI1: アイコン, AJ1: テキスト)
    sheet.getCell('AI1').fill = { type: 'pattern', pattern: 'lightDown', fgColor: { argb: 'FF475569' } };
    sheet.getCell('AI1').border = borderBox;
    sheet.getCell('AJ1').value = '外出';
    sheet.getCell('AJ1').font = { name: 'Meiryo', size: 8 };

    // RW (AN1: アイコン, AO1: テキスト)
    sheet.getCell('AN1').fill = { type: 'pattern', pattern: 'lightVertical', fgColor: { argb: 'FF475569' } };
    sheet.getCell('AN1').border = borderBox;
    sheet.getCell('AO1').value = 'RW';
    sheet.getCell('AO1').font = { name: 'Meiryo', size: 8 };

    // 食事（AR1: アイコン, AS1: テキスト）
    sheet.getCell('AR1').value = '●';
    sheet.getCell('AR1').font = { name: 'Meiryo', size: 8 };
    sheet.getCell('AR1').alignment = { vertical: 'middle', horizontal: 'center' };
    sheet.getCell('AS1').value = '食事';
    sheet.getCell('AS1').font = { name: 'Meiryo', size: 8 };

    // 移動（AW1: アイコン, AX1: テキスト）
    sheet.getCell('AW1').fill = { type: 'pattern', pattern: 'lightHorizontal', fgColor: { argb: 'FF475569' } };
    sheet.getCell('AW1').border = borderBox;
    sheet.getCell('AX1').value = '移動';
    sheet.getCell('AX1').font = { name: 'Meiryo', size: 8 };

    // AZ1: 目標
    sheet.getCell('AZ1').value = `目標：${goalDisplayText}`;
    sheet.getCell('AZ1').font = { name: 'Meiryo', size: 8.5, bold: true, color: { argb: 'FF000000' } };
    sheet.getCell('AZ1').alignment = { vertical: 'middle', horizontal: 'left' };
    sheet.getRow(1).height = 20;

    // -------------------------------------------------------------
    // 3. 表ヘッダー定義（Row 2 & Row 3）
    // -------------------------------------------------------------
    sheet.mergeCells('A2:A3'); sheet.getCell('A2').value = '日\n付';
    sheet.mergeCells('B2:B3'); sheet.getCell('B2').value = '曜\n日';
    sheet.mergeCells('C2:AY2'); sheet.getCell('C2').value = '睡眠・外出等の時間';
    sheet.getCell('AY3').value = '睡眠計';

    sheet.mergeCells('AZ2:BC2'); sheet.getCell('AZ2').value = '疲労指数';
    sheet.mergeCells('BD2:BG2'); sheet.getCell('BD2').value = '気分指数';
    sheet.mergeCells('BH2:BH3'); sheet.getCell('BH2').value = '備　考';

    // 子ヘッダー：時間 0〜23（2セル結合）
    for (let h = 0; h < 24; h++) {
        const startC = 3 + h * 2;
        sheet.mergeCells(3, startC, 3, startC + 1);
        sheet.getCell(3, startC).value = h;
    }

    // 指数ラベル（Row 3）
    const condHeaders = ['AM\n起床時', 'RW\n開始時', 'RW\n終了時', 'PM\n就寝時'];
    condHeaders.forEach((text, i) => {
        sheet.getCell(3, 52 + i).value = text;
        sheet.getCell(3, 56 + i).value = text;
    });

    // ◀ 行の高さをともに 20 に統一！
    sheet.getRow(2).height = 22;
    sheet.getRow(3).height = 22;

    for (let r = 2; r <= 3; r++) {
        const row = sheet.getRow(r);
        for (let col = 1; col <= 60; col++) {
            const cell = row.getCell(col);
            cell.font = { name: 'Meiryo', size: col >= 52 && col <= 59 ? 6.5 : 7.5, bold: false, color: { argb: 'FF000000' } };
            cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
            cell.border = {
                top: { style: 'thin', color: { argb: 'FF000000' } },
                bottom: { style: 'thin', color: { argb: 'FF000000' } },
                left: { style: 'thin', color: { argb: 'FF000000' } },
                right: { style: 'thin', color: { argb: 'FF000000' } },
            };
        }
    }

    // タイトル行のブロック外枠を太枠に
    [1, 2, 51, 55, 59, 60].forEach((colIdx) => {
        sheet.getCell(2, colIdx).border = { ...sheet.getCell(2, colIdx).border, right: { style: 'medium', color: { argb: 'FF000000' } } };
        sheet.getCell(3, colIdx).border = { ...sheet.getCell(3, colIdx).border, right: { style: 'medium', color: { argb: 'FF000000' } } };
    });
    sheet.getCell(2, 1).border = { ...sheet.getCell(2, 1).border, left: { style: 'medium', color: { argb: 'FF000000' } } };
    sheet.getCell(3, 1).border = { ...sheet.getCell(3, 1).border, left: { style: 'medium', color: { argb: 'FF000000' } } };
    for (let c = 1; c <= 60; c++) {
        sheet.getCell(2, c).border = { ...sheet.getCell(2, c).border, top: { style: 'medium', color: { argb: 'FF000000' } } };
    }

    // -------------------------------------------------------------
    // 4. データ行の書き込み（Row 4〜）
    // -------------------------------------------------------------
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
    let rowIdx = 4;

    for (let i = 0; i < dateList.length; i++) {
        const dStr = dateList[i];
        const dayNum = Number(dStr.split('-')[2]);
        const dObj = new Date(dStr);
        const dayStr = daysOfWeek[dObj.getDay()];
        const isWeekend = dayStr === '土' || dayStr === '日';

        const row = sheet.getRow(rowIdx);
        row.height = 20;

        // 全セル初期スタイル（罫線は黒ベース）
        for (let col = 1; col <= 60; col++) {
            const cell = row.getCell(col);
            cell.font = { name: 'Meiryo', size: 8 };
            cell.alignment = { vertical: 'middle', horizontal: col === 60 ? 'left' : 'center' };

            const isHourLine = (col >= 3 && col <= 50) && (col % 2 === 0);
            const isHalfHourLine = (col >= 3 && col <= 50) && (col % 2 !== 0);
            const isConditionInner = (col >= 52 && col <= 54) || (col >= 56 && col <= 58);
            const isBottomMedium = dayNum === 9;

            cell.border = {
                top: { style: 'thin', color: { argb: 'FF000000' } },
                bottom: { style: isBottomMedium ? 'medium' : 'thin', color: { argb: 'FF000000' } },
                left: { style: 'thin', color: { argb: 'FF000000' } },
                right: {
                    style: isHourLine ? 'thin' : (isHalfHourLine || isConditionInner ? 'hair' : 'thin'),
                    color: { argb: 'FF000000' }
                },
            };
        }

        // 大枠の太枠区切り線（黒）
        [1, 2, 51, 55, 59, 60].forEach((colIdx) => {
            const cell = row.getCell(colIdx);
            cell.border = { ...cell.border, right: { style: 'medium', color: { argb: 'FF000000' } } };
        });
        row.getCell(1).border = { ...row.getCell(1).border, left: { style: 'medium', color: { argb: 'FF000000' } } };

        // 日付・曜日印字
        row.getCell(1).value = dayNum;
        row.getCell(2).value = dayStr;
        if (isWeekend) {
            row.getCell(1).font = { name: 'Meiryo', size: 8, color: { argb: 'FFDC2626' } };
            row.getCell(2).font = { name: 'Meiryo', size: 8, color: { argb: 'FFDC2626' } };
        }

        // ---------------------------------------------------------
        // 活動ログマッピング（48スロット配列による競合調停）
        // ---------------------------------------------------------
        let mainSleepHours = 0;
        let napHours = 0;

        // 1日を48スロット（30分単位）の配列として初期化
        type SlotInfo = {
            act: DbActivityLog;
            priority: number; // 割り込み・長尺判定用
        };
        const daySlots: (SlotInfo | null)[] = Array(48).fill(null);

        // その日に関わるタスクを抽出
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

                // スロットへの割り当て（交差・内包・後勝ちルール）
                for (let s = startSlot; s <= endSlot; s++) {
                    const current = daySlots[s];
                    if (!current) {
                        daySlots[s] = { act, priority: durationH };
                    } else {
                        // 競合時：開始が遅いタスク（後勝ち・割り込み）または短時間の集中タスクを優先上書き
                        const currentStart = new Date(current.act.start_time).getTime();
                        const newStart = new Date(act.start_time).getTime();
                        if (newStart >= currentStart) {
                            daySlots[s] = { act, priority: durationH };
                        }
                    }
                }
            }
        });

        // ---------------------------------------------------------
        // スロットの描画 ＆ 連続区間の安全マージ（絶対に重複マージしない）
        // ---------------------------------------------------------
        // ① 全スロットの色・模様・食事ドットを塗る（カスになっても模様は完全維持！）
        for (let s = 0; s < 48; s++) {
            const slot = daySlots[s];
            const col = 3 + s;
            const cell = row.getCell(col);

            if (slot) {
                const cat = slot.act.category;
                if (cat === '食事') {
                    cell.value = '●';
                    cell.font = { name: 'Meiryo', size: 7, color: { argb: 'FF000000' } };
                } else if (cat === '睡眠') {
                    cell.fill = { type: 'pattern', pattern: 'darkGray', fgColor: { argb: 'FF64748B' } };
                } else if (cat === '外出') {
                    cell.fill = { type: 'pattern', pattern: 'lightDown', fgColor: { argb: 'FF475569' } };
                } else if (cat === 'RW(活動)') {
                    cell.fill = { type: 'pattern', pattern: 'lightVertical', fgColor: { argb: 'FF475569' } };
                } else if (cat === '移動') {
                    cell.fill = { type: 'pattern', pattern: 'lightHorizontal', fgColor: { argb: 'FF475569' } };
                } else {
                    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
                }
            }
        }

        // ② 同一タスクが連続している区間をスキャンして安全にセル結合（文字印字）
        let runStart = 0;
        while (runStart < 48) {
            const slot = daySlots[runStart];
            if (!slot) {
                runStart++;
                continue;
            }

            let runEnd = runStart;
            while (runEnd + 1 < 48 && daySlots[runEnd + 1]?.act.id === slot.act.id) {
                runEnd++;
            }

            const startCol = 3 + runStart;
            const endCol = 3 + runEnd;
            const cat = slot.act.category;

            // 外出・RW かつ 2スロット（1時間）以上連続していれば結合して文字を入れる
            if ((cat === '外出' || cat === 'RW(活動)')) {
                const taskLabel = slot.act.task_name || (cat === '外出' ? '外出' : 'RW');
                if (startCol < endCol) {
                    sheet.mergeCells(rowIdx, startCol, rowIdx, endCol);
                    const mergedCell = row.getCell(startCol);
                    mergedCell.value = taskLabel;
                    mergedCell.font = { name: 'Meiryo', size: 6.5, bold: true, color: { argb: 'FF000000' } };
                    mergedCell.alignment = { vertical: 'middle', horizontal: 'center' };
                } else {
                    // 1スロット（30分）しかない場合は結合せず、左寄せで文字を収める（またはアイコン）
                    const singleCell = row.getCell(startCol);
                    singleCell.value = taskLabel;
                    singleCell.font = { name: 'Meiryo', size: 5.5, bold: true, color: { argb: 'FF000000' } };
                    singleCell.alignment = { vertical: 'middle', horizontal: 'center' };
                }
            }

            runStart = runEnd + 1;
        }

        // 活動目安線（8:00と17:00の赤色二重線）
        if (showActiveGuide) {
            const col8 = 3 + activeStartHour * 2;
            const col17 = 3 + activeEndHour * 2 - 1;
            row.getCell(col8).border = { ...row.getCell(col8).border, left: { style: 'double', color: { argb: 'FFDC2626' } } };
            row.getCell(col17).border = { ...row.getCell(col17).border, right: { style: 'double', color: { argb: 'FFDC2626' } } };
        }

        // 睡眠計
        const round1 = (num: number) => Math.round(num * 10) / 10;
        let sleepStr = '-';
        if (mainSleepHours > 0 || napHours > 0) {
            const mStr = mainSleepHours > 0 ? `${round1(mainSleepHours)}` : '0';
            sleepStr = napHours > 0 ? `${mStr}+${round1(napHours)}` : mStr;
        }
        row.getCell(51).value = sleepStr;
        row.getCell(51).font = { name: 'Meiryo', size: 7.5, bold: true };

        // 疲労 ＆ 気分指数
        const dayConds = conditions.filter((c) => c.target_date === dStr);
        const getCond = (k: string) => dayConds.find((c) => c.timing_key === k);
        const timings = [
            CONDITION_TIMING_KEYS.WAKE,
            CONDITION_TIMING_KEYS.START,
            CONDITION_TIMING_KEYS.END,
            CONDITION_TIMING_KEYS.SLEEP,
        ];

        timings.forEach((key, idx) => {
            const hit = getCond(key);
            row.getCell(52 + idx).value = hit && hit.fatigue_score != null ? scoreToLevel(hit.fatigue_score) : '';
        });
        timings.forEach((key, idx) => {
            const hit = getCond(key);
            row.getCell(56 + idx).value = hit && hit.mood_score != null ? 6 - scoreToLevel(hit.mood_score) : '';
        });

        // 備考欄
        const dayTweets = tweets.filter(
            (t) => formatYYYYMMDD(new Date(t.posted_at)) === dStr && t.is_shared_to_sheet && !options.excludedTweetIds?.includes(t.id)
        );
        const remarksParts: string[] = [];
        dayTweets.forEach((tw) => remarksParts.push(tw.content));
        activities.filter((a) => formatYYYYMMDD(new Date(a.start_time)) === dStr && a.comment).forEach((a) => remarksParts.push(`(${a.task_name}: ${a.comment})`));

        const remarkCell = row.getCell(60);
        remarkCell.value = remarksParts.join(' ');
        remarkCell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
        remarkCell.font = { name: 'Meiryo', size: 7 };

        rowIdx++;
    }

    // -------------------------------------------------------------
    // 5. 最下部リピートフッター（上下太枠 ＆ 3行目と同じ縦線ルール）
    // -------------------------------------------------------------
    const footerRow = sheet.getRow(rowIdx);
    footerRow.height = 18;
    for (let c = 1; c <= 60; c++) {
        const cell = footerRow.getCell(c);
        cell.font = { name: 'Meiryo', size: 7, color: { argb: 'FF000000' } };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };

        // ◀ フッター行は内部もすべて通常の「実線 (thin)」にする！点線・極細線を排除
        cell.border = {
            top: { style: 'medium', color: { argb: 'FF000000' } },
            bottom: { style: 'medium', color: { argb: 'FF000000' } },
            left: { style: 'thin', color: { argb: 'FF000000' } },
            right: { style: 'thin', color: { argb: 'FF000000' } },
        };
    }

    // フッターの大枠太枠区切り
    [1, 2, 51, 55, 59, 60].forEach((colIdx) => {
        footerRow.getCell(colIdx).border = { ...footerRow.getCell(colIdx).border, right: { style: 'medium', color: { argb: 'FF000000' } } };
    });
    footerRow.getCell(1).border = { ...footerRow.getCell(1).border, left: { style: 'medium', color: { argb: 'FF000000' } } };

    // 0〜23時の数字リピート（2セル結合）
    for (let h = 0; h < 24; h++) {
        const startC = 3 + h * 2;
        sheet.mergeCells(rowIdx, startC, rowIdx, startC + 1);
        footerRow.getCell(startC).value = h;
    }
    footerRow.getCell(51).value = '睡眠計';
    footerRow.getCell(52).value = 'AM';
    footerRow.getCell(55).value = 'PM';
    footerRow.getCell(56).value = 'AM';
    footerRow.getCell(59).value = 'PM';

    // -------------------------------------------------------------
    // 6. エクスポート実行
    // -------------------------------------------------------------
    // ◀ スタックオーバーフローを起こさない防弾 Uint8Array ➔ Base64 変換関数
    function uint8ArrayToBase64(uint8Array: Uint8Array): string {
        let binary = '';
        const len = uint8Array.byteLength;
        const chunkSize = 8192; // 8KBずつ安全に小分け処理
        for (let i = 0; i < len; i += chunkSize) {
            const chunk = uint8Array.subarray(i, Math.min(i + chunkSize, len));
            binary += String.fromCharCode.apply(null, chunk as unknown as number[]);
        }
        return typeof btoa !== 'undefined' ? btoa(binary) : Buffer.from(binary, 'binary').toString('base64');
    }
    
    logger.info('ExportEngine', 'バイナリバッファの書き出し中...');
        const buffer = await workbook.xlsx.writeBuffer();
        const guestPart = options.guestName?.trim() ? `${options.guestName.trim()}_` : '';
        const fileName = `生活リズム表_${guestPart}${options.startDate}_${options.endDate}.xlsx`;

        if (Platform.OS === 'web') {
            const blob = new Blob([buffer], {
                type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            });
            const url = window.URL.createObjectURL(blob);
            const anchor = document.createElement('a');
            anchor.href = url;
            anchor.download = fileName;
            anchor.click();
            window.URL.revokeObjectURL(url);
            logger.info('ExportEngine', 'Webブラウザでのダウンロードトリガー完了');
        } else {
            // ネイティブ（Android / iOS）環境
            try {
                const uint8Array = new Uint8Array(buffer as ArrayBuffer);
                const base64Data = uint8ArrayToBase64(uint8Array); // ◀ スタックあふれを物理的に防止！
                const fileUri = `${FileSystem.documentDirectory}${fileName}`;

                await FileSystem.writeAsStringAsync(fileUri, base64Data, {
                    encoding: FileSystem.EncodingType.Base64,
                });
                logger.info('ExportEngine', `端末内ファイル保存成功: ${fileUri}`);

                if (await Sharing.isAvailableAsync()) {
                    await Sharing.shareAsync(fileUri, {
                        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                        dialogTitle: '生活リズム表を出力・共有',
                        UTI: 'com.microsoft.excel.xlsx',
                    });
                    logger.info('ExportEngine', 'OS共有シート起動完了');
                }
            } catch (fsError: any) {
                logger.error('ExportEngine', 'ネイティブファイル書き込み・共有でエラー', ERROR_CODES.EXP_FILE_WRITE_FAILED, fsError);
                throw new Error(`[${ERROR_CODES.EXP_FILE_WRITE_FAILED}] 端末へのファイル保存に失敗しました`);
            }
        }
    } catch (buildError: any) {
        logger.error('ExportEngine', '帳票構築中の例外', ERROR_CODES.EXP_WORKBOOK_BUILD_FAILED, buildError);
        throw buildError;
    }
};