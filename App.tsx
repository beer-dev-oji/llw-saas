// App.tsx
import React, { useState, useEffect, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
  Modal,
  Switch,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Session } from '@supabase/supabase-js';

// サービス・ユーティリティ群
import { supabase } from './src/services/supabase';
import { UnifiedLogItem, DbActivityLog, DbTweetLog, DbActiveTask, SleepType, DbConditionLog} from './src/types';
import { formatYYYYMMDD, formatHHMM } from './src/utils/security';
import { DbWeeklyGoal, DbCustomCategory } from './src/types';
import { JEED_DEFAULT_CATEGORIES } from './src/constants/theme';

// コンポーネント群
// --- ビューコンポーネント ---
import { PublicLandingSection } from './src/components/views/PublicLandingSection';
import { ActiveBar } from './src/components/views/ActiveBar';
import { TimelineItem } from './src/components/views/TimelineItem';
import { DayTimeBarView } from './src/components/views/DayTimeBarView';

// --- モーダルコンポーネント ---
import { ConfirmModal } from './src/components/common/ConfirmModal';
import { BaseModal } from './src/components/common/BaseModal';

// --- 各種モーダル ---
import { TweetModal } from './src/components/modals/TweetModal';
import { StartTaskModal } from './src/components/modals/StartTaskModal';
import { FinishTaskModal } from './src/components/modals/FinishTaskModal';
import { EditLogModal } from './src/components/modals/EditLogModal';
import { ConditionModal } from './src/components/modals/ConditionModal';
import { WeeklyGoalModal } from './src/components/modals/WeeklyGoalModal';
import { ExportModal } from './src/components/modals/ExportModal';
import { CategorySettingsModal } from './src/components/modals/CategorySettingsModal';

// --- 週間目標保存ハンドラー ---
function getThisMondayDateStr(date: Date = new Date()): string {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day; // 月曜起算
  d.setDate(d.getDate() + diff);
  return formatYYYYMMDD(d);
};

export default function App() {
  // 基本ステート
  const [session, setSession] = useState<Session | null>(null); // サインイン済みセッション情報
  const [loading, setLoading] = useState(true); // 初回ロード中のローディング表示用
  const [isFabOpen, setIsFabOpen] = useState(false);  // フローティングアクションボタンの開閉状態
  const [refreshing, setRefreshing] = useState(false);  // データ同期中のリフレッシュ表示用
  const [toastMessage, setToastMessage] = useState<string | null>(null);  // トースト表示用ステート

  // 認証用ステート
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  // 業務データステート
  const [activities, setActivities] = useState<DbActivityLog[]>([]);
  const [tweets, setTweets] = useState<DbTweetLog[]>([]);
  const [activeTask, setActiveTask] = useState<DbActiveTask | null>(null);

  // モーダル開閉ステート
  const [isTweetModalVisible, setIsTweetModalVisible] = useState(false);
  const [isStartModalVisible, setIsStartModalVisible] = useState(false);
  const [isFinishModalVisible, setIsFinishModalVisible] = useState(false);
  const [editingLog, setEditingLog] = useState<UnifiedLogItem | null>(null);
  const [isSettingsMenuVisible, setIsSettingsMenuVisible] = useState(false);

  // ビュー切替ステート
  const [viewMode, setViewMode] = useState<'timeline' | 'bar'>('timeline');
  
// 体調ログステート
  const [conditions, setConditions] = useState<DbConditionLog[]>([]);

  // 24時間バー表示用の現在日付ステート
  const [currentBarDate, setCurrentBarDate] = useState<string>(() => formatYYYYMMDD(new Date()));

  // 空き枠タップ時の手動登録用ステート
  const [emptySlotConfig, setEmptySlotConfig] = useState<{
    date: string;
    startTime: string;
    endTime: string;
  } | null>(null);

  // 体調打刻モーダル用ステート
  const [conditionModalConfig, setConditionModalConfig] = useState<{
    visible: boolean;
    targetDate: string;
    timingKey: string;
    timingLabel: string;
    currentFatigueScore?: number | null;
    currentMoodScore?: number | null;
  }>({
    visible: false,
    targetDate: formatYYYYMMDD(new Date()),
    timingKey: 'wake',
    timingLabel: '起床',
  });

  // 週次目標ステート
  const [weeklyGoals, setWeeklyGoals] = useState<DbWeeklyGoal[]>([]);
  const [isGoalModalVisible, setIsGoalModalVisible] = useState(false);
  const currentWeekStart = useMemo(() => getThisMondayDateStr(new Date()), []);

  // 今週の目標（存在しなければ undefined）
  const thisWeekGoal = useMemo(() => {
    return weeklyGoals.find((g) => g.week_start_date === currentWeekStart);
  }, [weeklyGoals, currentWeekStart]);

  // カテゴリ設定ステート
  const [categories, setCategories] = useState<DbCustomCategory[]>(JEED_DEFAULT_CATEGORIES);
  const [isCategoryModalVisible, setIsCategoryModalVisible] = useState(false);

  // エクスポートモーダルステート
  const [isExportModalVisible, setIsExportModalVisible] = useState(false); 

  // 汎用確認ダイアログステート
  const [confirmConfig, setConfirmConfig] = useState<{
    visible: boolean;
    title: string;
    message: string;
    confirmText?: string;
    isDestructive?: boolean;
    onConfirm: () => void;
    onCancel?: () => void;
  }>({
    visible: false,
    title: '',
    message: '',
    onConfirm: () => { },
  });

  // パスワードリセットモーダルステート
  const [isResetModalVisible, setIsResetModalVisible] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [isResetSending, setIsResetSending] = useState(false);

  // 新パスワード更新モーダル用ステート
  const [isUpdatePasswordModalVisible, setIsUpdatePasswordModalVisible] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  // 新パスワード設定を中断した時の強制ログアウト処理
  const handleCancelUpdatePassword = async () => {
    setIsUpdatePasswordModalVisible(false);
    setNewPassword('');
    await supabase.auth.signOut(); // ◀ トークンを破棄してログイン画面に戻す！
  };

  // トースト表示関数
  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => setToastMessage(null), 1500);
  };

  // 初回ロード時にセッションを取得
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    // 認証状態の変化を監視
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      // リカバリーリンク経由で戻ってきた時に新パスワード入力モーダルを開く
      if (event === 'PASSWORD_RECOVERY') {
        setIsUpdatePasswordModalVisible(true);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session?.user) {
      fetchAllData();
    }
  }, [session]);

  // 活動目安線の表示設定
  const [showActiveTimeGuide, setShowActiveTimeGuide] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem('@LLW:showActiveTimeGuide').then((val) => {
      if (val !== null) setShowActiveTimeGuide(val === 'true');
    });
  }, []);

  // 活動目安線の表示設定を切り替える関数
  const handleToggleActiveGuide = async (value: boolean) => {
    setShowActiveTimeGuide(value);
    await AsyncStorage.setItem('@LLW:showActiveTimeGuide', String(value));
  };

  // データ取得関数
  const fetchAllData = async () => {
    if (!session?.user) return;
    try {
      const { data: actData } = await supabase
        .from('activity_logs')
        .select('*')
        .eq('is_deleted', false)
        .order('start_time', { ascending: false });

      if (actData) setActivities(actData as DbActivityLog[]);

      // つぶやきデータの取得
      const { data: tweetData } = await supabase
        .from('tweet_logs')
        .select('*')
        .eq('is_deleted', false)
        .order('posted_at', { ascending: false });

      if (tweetData) setTweets(tweetData as DbTweetLog[]);

      // 
      const { data: activeData } = await supabase
        .from('active_tasks')
        .select('*')
        .eq('user_id', session.user.id)
        .maybeSingle();

      setActiveTask(activeData as DbActiveTask | null);

      // 体調ログの取得
      const { data: condData } = await supabase
        .from('condition_logs')
        .select('*')
        .order('target_date', { ascending: false });

      if (condData) setConditions(condData as DbConditionLog[]);

      // 週次目標の取得
      const { data: goalData } = await supabase
        .from('weekly_goals')
        .select('*')
        .order('week_start_date', { ascending: false });

      if (goalData) setWeeklyGoals(goalData as DbWeeklyGoal[]);

      // 🎨 カテゴリマスターの取得
      const { data: catData } = await supabase
        .from('custom_categories')
        .select('*')
        .order('sort_order', { ascending: true });

      if (catData && catData.length > 0) {
        setCategories(catData as DbCustomCategory[]);
      } else {
        // 初回等で未登録の場合はJEED標準を自動投入
        const initData = JEED_DEFAULT_CATEGORIES.map((c) => ({
          user_id: session.user.id,
          name: c.name,
          color: c.color,
          icon: c.icon,
          sort_order: c.sort_order,
          print_pattern: c.print_pattern,
        }));
        const { data: inserted } = await supabase
          .from('custom_categories')
          .insert(initData)
          .select();
        if (inserted) setCategories(inserted as DbCustomCategory[]);
      }

    } catch (e) {
      console.error('Fetch error:', e);
    }
  };

  // データ同期ボタンハンドラー
  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchAllData();
    setRefreshing(false);
    showToast('☁️ 最新データと同期しました');
  };

  // 過去の記録からカテゴリごとのタスク名を抽出してサジェスト用マップを作成
  const historySuggestions = useMemo(() => {
    const map: Record<string, string[]> = {};
    activities.forEach((act) => {
      if (act.category && act.task_name && act.task_name !== act.category) {
        if (!map[act.category]) map[act.category] = [];
        if (!map[act.category].includes(act.task_name)) {
          map[act.category].push(act.task_name);
        }
      }
    });
    Object.keys(map).forEach((cat) => {
      map[cat] = map[cat].slice(0, 8);
    });
    return map;
  }, [activities]);

  // タイムライン表示用に活動ログとつぶやきを統合して時系列ソート
  const unifiedLogs = useMemo<UnifiedLogItem[]>(() => {
    const items: UnifiedLogItem[] = [];

    activities.forEach((act) => {
      const startDate = new Date(act.start_time);
      const endDate = new Date(act.end_time);
      const m = startDate.getMonth() + 1;
      const d = startDate.getDate();
      const startHHMM = formatHHMM(startDate);
      const endHHMM = formatHHMM(endDate);

      items.push({
        id: act.id,
        type: 'TASK',
        timestamp: act.start_time,
        displayTime: `${m}/${d} ${startHHMM}`,
        title: act.task_name,
        category: act.category,
        sleepType: act.sleep_type,
        duration: `${act.duration_min}m (${startHHMM}-${endHHMM})`,
        durationMin: act.duration_min,
        comment: act.comment || '',
        rawActivity: act,
      });
    });

    tweets.forEach((tw) => {
      const postDate = new Date(tw.posted_at);
      const m = postDate.getMonth() + 1;
      const d = postDate.getDate();
      const hhmm = formatHHMM(postDate);

      items.push({
        id: tw.id,
        type: 'TWEET',
        timestamp: tw.posted_at,
        displayTime: `${m}/${d} ${hhmm}`,
        comment: tw.content,
        isSharedToSheet: tw.is_shared_to_sheet,
        rawTweet: tw,
      });
    });

    return items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [activities, tweets]);

  // アクションハンドラー
  const handlePostTweet = async (content: string, isSharedToSheet: boolean) => {
    if (!session?.user) return;
    const { data, error } = await supabase
      .from('tweet_logs')
      .insert({
        user_id: session.user.id,
        content,
        is_shared_to_sheet: isSharedToSheet,
      })
      .select()
      .single();

    if (!error && data) {
      setTweets((prev) => [data as DbTweetLog, ...prev]);
      showToast('💬 つぶやきを記録しました');
    } else {
      alert(`投稿エラー: ${error?.message}`);
    }
  };

  // リアルタイム計測開始時の保存処理
  const handleStartRealtime = async (title: string, category: string, sleepType: SleepType | null) => {
    if (!session?.user) return;
    const newTask: DbActiveTask = {
      user_id: session.user.id,
      title,
      category,
      start_time: new Date().toISOString(),
      device_info: Platform.OS,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase.from('active_tasks').upsert(newTask);
    if (!error) {
      setActiveTask(newTask);
      showToast('⏱ 計測をスタートしました！');
    }
  };

  // タスク完了時の保存処理
  const handleFinishSave = async (comment: string, diffMin: number, startStr: string, endStr: string) => {
    if (!session?.user || !activeTask) return;
    const now = new Date();
    const startDate = new Date(activeTask.start_time);

    const payload = {
      user_id: session.user.id,
      category: activeTask.category || '活動',
      task_name: activeTask.title,
      sleep_type: activeTask.category === '睡眠' ? 'MAIN' : null,
      start_time: startDate.toISOString(),
      end_time: now.toISOString(),
      duration_min: diffMin,
      comment: comment || null,
    };

    const { data, error } = await supabase
      .from('activity_logs')
      .insert(payload)
      .select()
      .single();

    if (!error && data) {
      await supabase.from('active_tasks').delete().eq('user_id', session.user.id);
      setActiveTask(null);
      setActivities((prev) => [data as DbActivityLog, ...prev]);
      setIsFinishModalVisible(false);
      showToast('🎉 タスクを完了・保存しました！');
    } else {
      alert(`保存エラー: ${error?.message}`);
    }
  };

  // 過去の記録を手動で保存する処理
  const handleSaveManual = async (
    title: string,
    category: string,
    sleepType: SleepType | null,
    targetDate: string,
    startTime: string,
    endTime: string,
    comment: string,
    durationMin: number
  ) => {
    if (!session?.user) return;
    const startDate = new Date(`${targetDate}T${startTime}:00`);
    // ◀ 日またぎ防弾：終了時刻が開始時刻より前なら終了日を翌日にする
    const endDate = new Date(`${targetDate}T${endTime}:00`);
    if (endTime < startTime) {
      endDate.setDate(endDate.getDate() + 1);
    }

    const payload = {
      user_id: session.user.id,
      category,
      task_name: title,
      sleep_type: sleepType,
      start_time: startDate.toISOString(),
      end_time: endDate.toISOString(),
      duration_min: durationMin,
      comment: comment || null,
    };

    const { data, error } = await supabase
      .from('activity_logs')
      .insert(payload)
      .select()
      .single();

    if (!error && data) {
      setActivities((prev) => [data as DbActivityLog, ...prev]);
      showToast('✍️ 過去の記録を保存しました');
    } else {
      alert(`保存エラー: ${error?.message}`);
    }
  };

  // 過去の記録を編集する処理
  const handleSaveEditTask = async (
    id: string,
    title: string,
    category: string,
    sleepType: SleepType | null,
    targetDate: string,
    startTime: string,
    endTime: string,
    comment: string,
    durationMin: number
  ) => {
    const startDate = new Date(`${targetDate}T${startTime}:00`);

    // 日またぎ防弾：終了時刻が開始時刻より前なら終了日を翌日にする
    const endDate = new Date(`${targetDate}T${endTime}:00`);
    if (endTime < startTime) {
      endDate.setDate(endDate.getDate() + 1);
    }

    const { data, error } = await supabase
      .from('activity_logs')
      .update({
        task_name: title,
        category,                     // ◀ カテゴリを確実に更新
        sleep_type: sleepType,        // ◀ 睡眠区分を確実に更新
        comment: comment || null,
        start_time: startDate.toISOString(),
        end_time: endDate.toISOString(),
        duration_min: durationMin,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (!error && data) {
      setActivities((prev) => prev.map((a) => (a.id === id ? (data as DbActivityLog) : a)));
      showToast('✏️ 記録を更新しました');
    }
  };

  // 過去のつぶやきを編集する処理
  const handleSaveEditTweet = async (id: string, content: string, isSharedToSheet: boolean) => {
    const { data, error } = await supabase
      .from('tweet_logs')
      .update({
        content,
        is_shared_to_sheet: isSharedToSheet,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (!error && data) {
      setTweets((prev) => prev.map((t) => (t.id === id ? (data as DbTweetLog) : t)));
      showToast('✏️ つぶやきを更新しました');
    }
  };

  // 記録削除の確認ダイアログ
  const handleRequestDelete = (item: UnifiedLogItem) => {
    setConfirmConfig({
      visible: true,
      title: '記録の削除',
      message: 'この記録を削除しますか？\n（クラウド上の記録も安全に整理されます）',
      confirmText: '削除する',
      isDestructive: true,
      onConfirm: async () => {
        setConfirmConfig((prev) => ({ ...prev, visible: false }));
        if (item.type === 'TASK') {
          await supabase.from('activity_logs').update({ is_deleted: true }).eq('id', item.id);
          setActivities((prev) => prev.filter((a) => a.id !== item.id));
        } else {
          await supabase.from('tweet_logs').update({ is_deleted: true }).eq('id', item.id);
          setTweets((prev) => prev.filter((t) => t.id !== item.id));
        }
        showToast('🗑 記録を削除しました');
      },
      onCancel: () => setConfirmConfig((prev) => ({ ...prev, visible: false })),
    });
  };

  // 認証関連ハンドラー
  const handleSignIn = async () => {
    setAuthError('');
    if (!email || !password) return;
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setAuthError(error.message);
  };

  // 新規登録ハンドラー
  const handleSignUp = async () => {
    setAuthError('');
    if (!email || !password) return;
    const { error } = await supabase.auth.signUp({ email, password });
    if (error) setAuthError(error.message);
  };

  // ログアウトハンドラー
  const handleSignOut = async () => {
    setIsSettingsMenuVisible(false);
    await supabase.auth.signOut();
    setActivities([]);
    setTweets([]);
    setActiveTask(null);
  };

  // 週次目標の保存処理
  const handleSaveWeeklyGoal = async (weekStartDate: string, goalText: string) => {
    if (!session?.user) return;
    const payload = {
      user_id: session.user.id,
      week_start_date: weekStartDate,
      goal_text: goalText,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from('weekly_goals')
      .upsert(payload, { onConflict: 'user_id,week_start_date' })
      .select()
      .single();

    if (!error && data) {
      setWeeklyGoals((prev) => {
        const filtered = prev.filter((g) => g.week_start_date !== weekStartDate);
        return [data as DbWeeklyGoal, ...filtered];
      });
      showToast('🎯 今週の目標を更新しました');
    } else {
      alert(`目標保存エラー: ${error?.message}`);
    }
  };

  // 体調保存ハンドラー
  const handleSaveCondition = async (
    targetDate: string,
    timingKey: string,
    fatigueScore: number,
    moodScore: number
  ) => {
    if (!session?.user) return;
    const payload = {
      user_id: session.user.id,
      target_date: targetDate,
      timing_key: timingKey,
      fatigue_score: fatigueScore,
      mood_score: moodScore,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from('condition_logs')
      .upsert(payload, { onConflict: 'user_id,target_date,timing_key' })
      .select()
      .single();

    if (!error && data) {
      setConditions((prev) => {
        const filtered = prev.filter(
          (c) => !(c.target_date === targetDate && c.timing_key === timingKey)
        );
        return [data as DbConditionLog, ...filtered];
      });
      showToast(`🌱 ${conditionModalConfig.timingLabel}の体調を記録しました`);
    } else {
      alert(`体調保存エラー: ${error?.message}`);
    }
  };

  // --- カテゴリマスター操作ハンドラー ---
  const handleSaveCategory = async (cat: Partial<DbCustomCategory>) => {
    if (!session?.user) return;

    if (cat.id) {
      // 更新
      const { data, error } = await supabase
        .from('custom_categories')
        .update({
          name: cat.name,
          color: cat.color,
          icon: cat.icon,
          print_pattern: cat.print_pattern,
          sort_order: cat.sort_order,
        })
        .eq('id', cat.id)
        .select()
        .single();

      if (!error && data) {
        setCategories((prev) => prev.map((c) => (c.id === cat.id ? (data as DbCustomCategory) : c)));
        showToast('🎨 カテゴリを更新しました');
      }
    } else {
      // 新規作成
      const { data, error } = await supabase
        .from('custom_categories')
        .insert({
          user_id: session.user.id,
          name: cat.name,
          color: cat.color,
          icon: cat.icon,
          print_pattern: cat.print_pattern,
          sort_order: cat.sort_order ?? (categories.length + 1),
        })
        .select()
        .single();

      if (!error && data) {
        setCategories((prev) => [...prev, data as DbCustomCategory]);
        showToast('✨ 新しいカテゴリを追加しました');
      }
    }
  };

  // カテゴリ削除ハンドラー
  const handleDeleteCategory = async (id: string) => {
    const { error } = await supabase.from('custom_categories').delete().eq('id', id);
    if (!error) {
      setCategories((prev) => prev.filter((c) => c.id !== id));
      showToast('🗑 カテゴリを削除しました');
    }
  };

  // カテゴリ並び替えハンドラー
  const handleReorderCategories = async (reordered: DbCustomCategory[]) => {
    setCategories(reordered); // UIを先行即時反映
    // DBの一括更新
    await Promise.all(
      reordered.map((c) =>
        supabase.from('custom_categories').update({ sort_order: c.sort_order }).eq('id', c.id)
      )
    );
  };

  // JEED標準カテゴリにリセットするハンドラー
  const handleResetToJeedDefault = async () => {
    if (!session?.user) return;
    // 既存を全削除してJEED標準をバルクインサート
    await supabase.from('custom_categories').delete().eq('user_id', session.user.id);

    const initData = JEED_DEFAULT_CATEGORIES.map((c) => ({
      user_id: session.user.id,
      name: c.name,
      color: c.color,
      icon: c.icon,
      sort_order: c.sort_order,
      print_pattern: c.print_pattern,
    }));

    const { data } = await supabase.from('custom_categories').insert(initData).select();
    if (data) {
      setCategories(data as DbCustomCategory[]);
      showToast('🔄 公認・JEED標準にリセットしました');
    }
  };

  // パスワードリセットメール送信ハンドラー
  const handleSendPasswordReset = async () => {
    if (!resetEmail.trim()) {
      setConfirmConfig({
        visible: true,
        title: '入力エラー',
        message: 'メールアドレスを入力してください。',
        confirmText: '閉じる',
        onConfirm: () => setConfirmConfig((prev) => ({ ...prev, visible: false })),
      });
      return;
    }
    setIsResetSending(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(resetEmail.trim(), {
        redirectTo: Platform.OS === 'web' && typeof window !== 'undefined'
          ? `${window.location.origin}`
          : undefined,
      });

      if (error) {
        setConfirmConfig({
          visible: true,
          title: '送信エラー',
          message: error.message,
          confirmText: '閉じる',
          onConfirm: () => setConfirmConfig((prev) => ({ ...prev, visible: false })),
        });
      } else {
        setIsResetModalVisible(false);
        setResetEmail('');
        // ◀ 美しいConfirmModalで完了案内を表示！
        setConfirmConfig({
          visible: true,
          title: '📧 メールの送信完了',
          message: 'パスワード再設定用の案内メールを送信しました。\nメールボックス（迷惑メールフォルダ含む）をご確認ください。',
          confirmText: '了解',
          onConfirm: () => setConfirmConfig((prev) => ({ ...prev, visible: false })),
        });
      }
    } catch (e: any) {
      setConfirmConfig({
        visible: true,
        title: '通信エラー',
        message: e.message || '予期せぬエラーが発生しました。',
        confirmText: '閉じる',
        onConfirm: () => setConfirmConfig((prev) => ({ ...prev, visible: false })),
      });
    } finally {
      setIsResetSending(false);
    }
  };

  // 新パスワード確定ハンドラー
  const handleUpdatePassword = async () => {
    if (newPassword.trim().length < 6) {
      setConfirmConfig({
        visible: true,
        title: '入力エラー',
        message: '新しいパスワードは6文字以上で入力してください。',
        confirmText: '閉じる',
        onConfirm: () => setConfirmConfig((prev) => ({ ...prev, visible: false })),
      });
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword.trim() });

      if (error) {
        setConfirmConfig({
          visible: true,
          title: '更新エラー',
          message: error.message,
          confirmText: '閉じる',
          onConfirm: () => setConfirmConfig((prev) => ({ ...prev, visible: false })),
        });
      } else {
        setIsUpdatePasswordModalVisible(false);
        setNewPassword('');
        showToast('🔒 パスワードを正常に変更しました！');
      }
    } catch (e: any) {
      setConfirmConfig({
        visible: true,
        title: '通信エラー',
        message: e.message || '予期せぬエラーが発生しました。',
        confirmText: '閉じる',
        onConfirm: () => setConfirmConfig((prev) => ({ ...prev, visible: false })),
      });
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  // Googleログインハンドラー（Web環境はカレントオリジンへリダイレクト）
  const handleGoogleSignIn = async () => {
    setAuthError('');
    try {
      const redirectTo =
        Platform.OS === 'web' && typeof window !== 'undefined'
          ? window.location.origin
          : undefined;

      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        },
      });

      if (error) {
        setAuthError(error.message);
      }
    } catch (e: any) {
      setAuthError(e.message || 'Google認証中にエラーが発生しました');
    }
  };
  
  // --- レンダリング ---
  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0288d1" />
      </View>
    );
  }

  // --- メインレンダリング ---
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <StatusBar style="dark" />

        {/* ヘッダー */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>LifeLog Watch</Text>
          {session && (
            <View style={styles.headerActions}>
              {/* 📑 生活リズム表エクスポートボタン */}
              <TouchableOpacity
                onPress={() => setIsExportModalVisible(true)}
                style={styles.iconBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={styles.iconText}>📑</Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={handleRefresh} style={styles.iconBtn}>
                <Text style={styles.iconText}>🔄</Text>
              </TouchableOpacity>
              {/* スマートな設定アイコン */}
              <TouchableOpacity onPress={() => setIsSettingsMenuVisible(true)} style={styles.iconBtn}>
                <Text style={styles.iconText}>⚙️</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* メインビュー切替タブ */}
        {session && (
          <View style={styles.viewModeTabs}>
            <TouchableOpacity
              style={[styles.viewTab, viewMode === 'timeline' && styles.viewTabActive]}
              onPress={() => setViewMode('timeline')}
            >
              <Text style={[styles.viewTabText, viewMode === 'timeline' && styles.viewTabTextActive]}>
                💬 タイムライン
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.viewTab, viewMode === 'bar' && styles.viewTabActive]}
              onPress={() => setViewMode('bar')}
            >
              <Text style={[styles.viewTabText, viewMode === 'bar' && styles.viewTabTextActive]}>
                ⏱ 24時間バー
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* 🎯 今週の目標バー（タップで即編集） */}
        {session && (
          <TouchableOpacity
            style={styles.goalBanner}
            activeOpacity={0.8}
            onPress={() => setIsGoalModalVisible(true)}
          >
            <Text style={styles.goalBannerIcon}>🎯</Text>
            <View style={styles.goalBannerContent}>
              <Text style={styles.goalBannerTitle}>今週の目標</Text>
              <Text style={styles.goalBannerText} numberOfLines={1}>
                {thisWeekGoal?.goal_text || '未設定（タップして目標を立てましょう）'}
              </Text>
            </View>
            <Text style={styles.goalBannerEdit}>✏️</Text>
          </TouchableOpacity>
        )}

        {/* トースト通知 */}
        {toastMessage && (
          <View style={styles.toastContainer} pointerEvents="none">
            <Text style={styles.toastText}>{toastMessage}</Text>
          </View>
        )}

        {!session ? (
          // ログイン画面
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={{ flex: 1 }}
          >
            <ScrollView
              contentContainerStyle={styles.authScrollContent}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.authCard}>
                <Text style={styles.authTitle}>🔐 LifeLog Watch</Text>
                <Text style={styles.authSubTitle}>生活リズムと心のタイムライン (SaaS版)</Text>
                {authError ? <Text style={styles.errorText}>⚠️ {authError}</Text> : null}

                {/* ◀ Googleアカウントでログインボタン */}
                <TouchableOpacity style={styles.googleBtn} activeOpacity={0.85} onPress={handleGoogleSignIn}>
                  <Text style={styles.googleIcon}>G</Text>
                  <Text style={styles.googleBtnText}>Googleアカウントでログイン / 新規登録</Text>
                </TouchableOpacity>

                {/* ◀ 区切り線 */}
                <View style={styles.dividerRow}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>またはメールアドレスで</Text>
                  <View style={styles.dividerLine} />
                </View>

                {/* メールアドレス入力フォーム */}
                <Text style={styles.inputLabel}>メールアドレス</Text>
                <TextInput
                  style={styles.authInput}
                  placeholder="name@example.com"
                  placeholderTextColor="#94a3b8"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                />

                {/* パスワード入力フォーム */}
                <Text style={styles.inputLabel}>パスワード (6文字以上)</Text>
                <TextInput
                  style={styles.authInput}
                  placeholder="••••••••"
                  placeholderTextColor="#94a3b8"
                  value={password}
                  onChangeText={setPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  secureTextEntry
                  returnKeyType="go"
                  onSubmitEditing={handleSignIn}
                />

                {/* ログイン・新規登録ボタン */}
                <View style={styles.authBtnRow}>
                  <TouchableOpacity style={[styles.authBtn, styles.loginBtn]} onPress={handleSignIn}>
                    <Text style={styles.btnText}>ログイン</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.authBtn, styles.signupBtn]} onPress={handleSignUp}>
                    <Text style={styles.btnText}>新規登録</Text>
                  </TouchableOpacity>
                </View>

                {/* パスワードリセットボタン */}
                <TouchableOpacity
                  style={styles.forgotBtn}
                  onPress={() => {
                    setResetEmail(email); // 入力済みのアドレスがあれば初期セット
                    setIsResetModalVisible(true);
                  }}
                >
                  <Text style={styles.forgotText}>パスワードをお忘れですか？</Text>
                </TouchableOpacity>
              </View>
              
              {/* 未ログイン時でもサービス説明と規約が読めるLPセクション */}
              <PublicLandingSection />
            </ScrollView>
          </KeyboardAvoidingView>
        ) : (
          // --- メインアプリ画面 ---
          <View style={{ flex: 1 }}>
            {activeTask && (
              <ActiveBar
                title={activeTask.title}
                category={activeTask.category}
                startTime={activeTask.start_time}
                onStop={() => setIsFinishModalVisible(true)}
              />
            )}
            {/* viewMode によるビュー切り替え */}
            {viewMode === 'timeline' ? (
              <ScrollView
                style={styles.timelineArea}
                contentContainerStyle={styles.timelineContent}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
              >
                {unifiedLogs.length === 0 ? (
                  <View style={styles.emptyContainer}>
                    <Text style={styles.emptyTitle}>まだ記録がありません</Text>
                    <Text style={styles.emptyDesc}>
                      「つぶやく」や「計測を始める」から最初のリズムを刻みましょう！
                    </Text>
                  </View>
                ) : (
                  unifiedLogs.map((item) => (
                    <TimelineItem
                      key={item.id}
                      item={item}
                      onEdit={(target) => setEditingLog(target)}
                      onDelete={handleRequestDelete}
                    />
                  ))
                )}
              </ScrollView>
            ) : (
              /* ⏱ 24時間バービュー */
                  <DayTimeBarView
                    currentDate={currentBarDate}
                    onDateChange={setCurrentBarDate}
                    activities={activities}
                    tweets={tweets}
                    conditions={conditions}
                    categories={categories}
                    showActiveTimeGuide={showActiveTimeGuide} 
                    activeStartHour={8}                      
                    activeEndHour={17}                       
                    onOpenConditionModal={(targetDate, key, label, fatigue, mood) => {
                      setConditionModalConfig({
                        visible: true,
                        targetDate: targetDate, // どの日の体調チップか正しくセット
                        timingKey: key,
                        timingLabel: label,
                        currentFatigueScore: fatigue,
                        currentMoodScore: mood,
                      });
                    }}
                    onEditTask={(item) => setEditingLog(item)}
                    onSelectEmptyTime={(targetDate, startTime) => {
                      const [sh] = startTime.split(':').map(Number);
                      const nextHour = (sh + 1) % 24;
                      const endTime = `${String(nextHour).padStart(2, '0')}:00`;

                      setEmptySlotConfig({
                        date: targetDate, // どの日の空き枠か正しくセット
                        startTime,
                        endTime,
                      });
                      setIsStartModalVisible(true);
                    }}
                  />
            )}

          </View>
        )}

        

        {/* 設定・アカウントメニューモーダル */}
        <Modal visible={isSettingsMenuVisible} animationType="fade" transparent onRequestClose={() => setIsSettingsMenuVisible(false)}>
          <View style={styles.settingsOverlay}>
            <View style={styles.settingsCard}>
              <Text style={styles.settingsTitle}>⚙️ アカウント設定</Text>
              <Text style={styles.settingsEmail}>ログイン中: {session?.user?.email}</Text>

              {/* 🎨 カテゴリ管理画面を開くボタンを追加 */}
              <TouchableOpacity
                style={styles.categoryMenuBtn}
                onPress={() => {
                  setIsSettingsMenuVisible(false);
                  setIsCategoryModalVisible(true);
                }}
              >
                <Text style={styles.categoryMenuBtnText}>🎨 カテゴリの管理・設定</Text>
              </TouchableOpacity>

              {/* 🚩 活動目安線の表示切替 */}
              <View style={styles.settingRow}>
                <View style={{ flex: 1, marginRight: 10 }}>
                  <Text style={styles.settingRowTitle}>活動目安線（8:00〜17:00）</Text>
                  <Text style={styles.settingRowDesc}>24時間バー上に開始・終了ガイド線を表示</Text>
                </View>
                <Switch
                  value={showActiveTimeGuide}
                  onValueChange={handleToggleActiveGuide}
                  trackColor={{ false: '#cbd5e1', true: '#93c5fd' }}
                  thumbColor={showActiveTimeGuide ? '#0288d1' : '#f8fafc'}
                />
              </View>

              <TouchableOpacity style={styles.logoutRowBtn} onPress={handleSignOut}>
                <Text style={styles.logoutRowText}>🚪 ログアウト</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.settingsCloseBtn} onPress={() => setIsSettingsMenuVisible(false)}>
                <Text style={styles.settingsCloseText}>閉じる</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* 🎨 カテゴリ管理モーダル */}
        <CategorySettingsModal
          visible={isCategoryModalVisible}
          categories={categories}
          onClose={() => setIsCategoryModalVisible(false)}
          onSaveCategory={handleSaveCategory}
          onDeleteCategory={handleDeleteCategory}
          onReorderCategories={handleReorderCategories}
          onResetToJeedDefault={handleResetToJeedDefault}
        />

        {/* 入力・編集・確認用モーダル群 */}
        <TweetModal
          visible={isTweetModalVisible}
          onClose={() => setIsTweetModalVisible(false)}
          onSubmit={handlePostTweet}
        />

        <StartTaskModal
          visible={isStartModalVisible}
          categories={categories}
          historySuggestions={historySuggestions}
          initialDate={emptySlotConfig?.date}
          initialStartTime={emptySlotConfig?.startTime}
          initialEndTime={emptySlotConfig?.endTime}
          onClose={() => {
            setIsStartModalVisible(false);
            setEmptySlotConfig(null);
          }}
          onStartRealtime={handleStartRealtime}
          onSaveManual={handleSaveManual}
        />

        <FinishTaskModal
          visible={isFinishModalVisible}
          title={activeTask?.title || ''}
          category={activeTask?.category}
          startTime={activeTask?.start_time || new Date().toISOString()}
          onClose={() => setIsFinishModalVisible(false)}
          onSave={handleFinishSave}
        />

        {/* 編集対象のログがある場合にのみ編集モーダルを表示 */}
        <EditLogModal
          visible={editingLog !== null}
          targetLog={editingLog}
          categories={categories}
          onClose={() => setEditingLog(null)}
          onSaveTask={handleSaveEditTask}
          onSaveTweet={handleSaveEditTweet}
        />

        {/* 汎用確認ダイアログ */}
        <ConfirmModal
          visible={confirmConfig.visible}
          title={confirmConfig.title}
          message={confirmConfig.message}
          confirmText={confirmConfig.confirmText}
          isDestructive={confirmConfig.isDestructive}
          onConfirm={confirmConfig.onConfirm}
          onCancel={confirmConfig.onCancel}
        />

        {/* 体調記録モーダル */}
        <ConditionModal
          visible={conditionModalConfig.visible}
          targetDate={conditionModalConfig.targetDate}
          timingKey={conditionModalConfig.timingKey}
          timingLabel={conditionModalConfig.timingLabel}
          currentFatigueScore={conditionModalConfig.currentFatigueScore}
          currentMoodScore={conditionModalConfig.currentMoodScore}
          onClose={() => setConditionModalConfig((prev) => ({ ...prev, visible: false }))}
          onSave={handleSaveCondition}
        />

        {/* 生活リズム表エクスポートモーダル */}
        <ExportModal
          visible={isExportModalVisible}
          onClose={() => setIsExportModalVisible(false)}
          activities={activities}
          conditions={conditions}
          tweets={tweets}
          weeklyGoals={weeklyGoals}                  
          showActiveGuide={showActiveTimeGuide}      
          onSuccessToast={showToast}
        />

        {/* 今週の目標編集モーダル */}
        <WeeklyGoalModal
          visible={isGoalModalVisible}
          weekStartDate={currentWeekStart}
          initialGoal={thisWeekGoal?.goal_text || ''}
          onClose={() => setIsGoalModalVisible(false)}
          onSave={handleSaveWeeklyGoal}
        />

        {/* パスワード再設定申請モーダル（BaseModalを流用） */}
        <BaseModal
          visible={isResetModalVisible}
          onClose={() => setIsResetModalVisible(false)}
          title="🔑 パスワードの再設定"
          subtitle="ご登録のメールアドレスに再設定案内をお送りします"
          maxWidth={400}
          footerButtons={
            <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'flex-end', width: '100%' }}>
              <TouchableOpacity
                style={styles.cancelModalBtn}
                onPress={() => setIsResetModalVisible(false)}
                disabled={isResetSending}
              >
                <Text style={styles.cancelModalText}>戻る</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.submitModalBtn}
                onPress={handleSendPasswordReset}
                disabled={isResetSending}
              >
                <Text style={styles.submitModalText}>{isResetSending ? '送信中...' : '再設定メールを送信'}</Text>
              </TouchableOpacity>
            </View>
          }
        >
          <Text style={styles.inputLabel}>登録メールアドレス：</Text>
          <TextInput
            style={styles.authInput}
            placeholder="name@example.com"
            placeholderTextColor="#94a3b8"
            value={resetEmail}
            onChangeText={setResetEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoFocus
          />
        </BaseModal>
        {/* パスワード更新モーダル（BaseModalを流用） */}
        <BaseModal
          visible={isUpdatePasswordModalVisible}
          onClose={handleCancelUpdatePassword} // ◀ ✕ボタンでも強制ログアウト
          title="🔒 新しいパスワードの設定"
          subtitle="新しいパスワード（6文字以上）を入力してください"
          maxWidth={400}
          footerButtons={
            <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'flex-end', width: '100%' }}>
              <TouchableOpacity
                style={styles.cancelModalBtn}
                onPress={handleCancelUpdatePassword} // ◀ キャンセルでも強制ログアウト
                disabled={isUpdatingPassword}
              >
                <Text style={styles.cancelModalText}>キャンセル（ログアウト）</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.submitModalBtn}
                onPress={handleUpdatePassword}
                disabled={isUpdatingPassword}
              >
                <Text style={styles.submitModalText}>
                  {isUpdatingPassword ? '更新中...' : 'パスワードを変更'}
                </Text>
              </TouchableOpacity>
            </View>
          }
        >
          <Text style={styles.inputLabel}>新しいパスワード：</Text>
          <TextInput
            style={styles.authInput}
            placeholder="••••••••"
            placeholderTextColor="#94a3b8"
            value={newPassword}
            onChangeText={setNewPassword}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            autoFocus
          />
        </BaseModal>
        {session && (
          <>
            {/* スピードダイヤル展開時の背景タップで閉じるオーバーレイ */}
            {isFabOpen && (
              <TouchableOpacity
                style={styles.fabBackdrop}
                activeOpacity={1}
                onPress={() => setIsFabOpen(false)}
              />
            )}

            {/* スピードダイヤルメニュー（FAB展開時に浮き出る） */}
            {isFabOpen && (
              <View style={styles.speedDialContainer}>
                {/* 1. ［上］💬 つぶやく */}
                <TouchableOpacity
                  style={styles.speedDialItem}
                  activeOpacity={0.8}
                  onPress={() => {
                    setIsFabOpen(false);
                    setIsTweetModalVisible(true);
                  }}
                >
                  <Text style={styles.speedDialLabel}>💬 つぶやく</Text>
                  <View style={[styles.dialCircleBtn, { backgroundColor: '#0288d1' }]}>
                    <Text style={styles.dialCircleIcon}>💬</Text>
                  </View>
                </TouchableOpacity>

                {/* 2. ［中（親指最短）］⏱ 計測を始める */}
                <TouchableOpacity
                  style={styles.speedDialItem}
                  activeOpacity={0.8}
                  onPress={() => {
                    setIsFabOpen(false);
                    if (activeTask) {
                      setConfirmConfig({
                        visible: true,
                        title: '計測中のタスクがあります',
                        message: `現在「${activeTask.title}」を計測中です。\n先に上部の「終了」を押して完了してください。`,
                        confirmText: '了解',
                        onConfirm: () => setConfirmConfig((prev) => ({ ...prev, visible: false })),
                      });
                      return;
                    }
                    setIsStartModalVisible(true);
                  }}
                >
                  <Text style={styles.speedDialLabel}>⏱ 計測を始める</Text>
                  <View style={[styles.dialCircleBtn, { backgroundColor: '#10b981' }]}>
                    <Text style={styles.dialCircleIcon}>⏱</Text>
                  </View>
                </TouchableOpacity>
              </View>
            )}

            {/* メインの丸型FAB（浮遊プラスボタン） */}
            <TouchableOpacity
              style={[styles.fabButton, isFabOpen && styles.fabButtonActive]}
              activeOpacity={0.85}
              onPress={() => setIsFabOpen((prev) => !prev)}
            >
              <Text style={[styles.fabIcon, isFabOpen && styles.fabIconRotated]}>
                {isFabOpen ? '✕' : '＋'}
              </Text>
            </TouchableOpacity>
          </>
        )}

      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    height: 56,
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#1e293b' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  iconBtn: { padding: 4 },
  iconText: { fontSize: 18 },
  toastContainer: {
    position: 'absolute',
    top: 66,
    alignSelf: 'center',
    backgroundColor: 'rgba(30, 41, 59, 0.95)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    zIndex: 9999,
    elevation: 6,
  },
  toastText: { color: '#ffffff', fontSize: 13, fontWeight: 'bold' },
  authScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  authCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 380,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 4,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  authTitle: { fontSize: 20, fontWeight: 'bold', color: '#1e293b', textAlign: 'center' },
  authSubTitle: { fontSize: 13, color: '#64748b', textAlign: 'center', marginTop: 4, marginBottom: 20 },
  errorText: { color: '#ef4444', fontSize: 12, textAlign: 'center', marginBottom: 12, fontWeight: 'bold' },
  inputLabel: { fontSize: 12, fontWeight: '600', color: '#475569', marginBottom: 6 },
  authInput: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    marginBottom: 14,
    color: '#1e293b',
  },
  authBtnRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
  authBtn: { flex: 1, height: 46, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  loginBtn: { backgroundColor: '#0288d1' },
  signupBtn: { backgroundColor: '#059669' },
  btnText: { color: '#ffffff', fontWeight: 'bold', fontSize: 14 },
  timelineArea: { flex: 1 },
  timelineContent: { padding: 16 },
  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 80 },
  emptyTitle: { fontSize: 16, fontWeight: 'bold', color: '#64748b' },
  emptyDesc: { fontSize: 13, color: '#94a3b8', marginTop: 6, textAlign: 'center', paddingHorizontal: 30 },
  footer: {
    flexDirection: 'row',
    padding: 12,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    gap: 12,
  },
  footerBtn: {
    flex: 1,
    height: 48,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tweetBtn: {
    backgroundColor: '#f0f9ff',
    borderWidth: 1,
    borderColor: '#bae6fd',
  },
  taskBtn: {
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  footerBtnText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1e293b',
  },
  goalBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f9ff',
    borderBottomWidth: 1,
    borderBottomColor: '#bae6fd',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  goalBannerIcon: { fontSize: 16, marginRight: 8 },
  goalBannerContent: { flex: 1 },
  goalBannerTitle: { fontSize: 10, fontWeight: 'bold', color: '#0369a1' },
  goalBannerText: { fontSize: 12, fontWeight: '600', color: '#0c4a6e', marginTop: 1 },
  goalBannerEdit: { fontSize: 13, color: '#0288d1', marginLeft: 8 },
  // 設定モーダル
  settingsOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  settingsCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    width: '100%',
    maxWidth: 360,
    elevation: 6,
  },
  settingsTitle: { fontSize: 16, fontWeight: 'bold', color: '#1e293b', marginBottom: 6 },
  settingsEmail: { fontSize: 13, color: '#64748b', marginBottom: 20 },
  logoutRowBtn: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 12,
  },
  logoutRowText: { color: '#ef4444', fontWeight: 'bold', fontSize: 14 },
  settingsCloseBtn: {
    backgroundColor: '#f1f5f9',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  settingsCloseText: { color: '#64748b', fontWeight: 'bold', fontSize: 13 },
  viewModeTabs: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    paddingHorizontal: 16,
    paddingVertical: 6,
    gap: 8,
  },
  viewTab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
  },
  viewTabActive: {
    backgroundColor: '#e0f2fe',
    borderWidth: 1,
    borderColor: '#38bdf8',
  },
  viewTabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
  },
  viewTabTextActive: {
    color: '#0288d1',
    fontWeight: 'bold',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 16,
  },
  settingRowTitle: { fontSize: 13, fontWeight: 'bold', color: '#1e293b' },
  settingRowDesc: { fontSize: 11, color: '#64748b', marginTop: 2 },
  categoryMenuBtn: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 12,
  },
  categoryMenuBtnText: { color: '#0288d1', fontWeight: 'bold', fontSize: 13 },
  forgotBtn: {
    marginTop: 16,
    alignItems: 'center',
    paddingVertical: 4,
  },
  forgotText: {
    fontSize: 12,
    color: '#0288d1',
    fontWeight: '600',
  },
  cancelModalBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
  },
  cancelModalText: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: 'bold',
  },
  submitModalBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#0288d1',
  },
  submitModalText: {
    fontSize: 13,
    color: '#ffffff',
    fontWeight: 'bold',
  },
  // 浮遊FABシステム
  fabBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.35)', // うっすら暗転
    zIndex: 998,
  },
  // メインFAB（60px統一）
  fabButton: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#0288d1',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
    zIndex: 1000,
  },
  fabButtonActive: {
    backgroundColor: '#334155', // 展開時は落ち着いたダークスレートに変化
  },
  fabIcon: {
    fontSize: 28,
    color: '#ffffff',
    fontWeight: 'bold',
    marginTop: Platform.OS === 'android' ? -2 : 0,
  },
  fabIconRotated: {
    fontSize: 22,
  },

  // スピードダイヤルコンテナ（右端 20px をピタリと同期）
  speedDialContainer: {
    position: 'absolute',
    bottom: 96, // 24 + 60 + 12px
    right: 20,  // ◀ メインFABと完全に同一直線上に並ぶ
    alignItems: 'flex-end',
    gap: 12,
    zIndex: 999,
  },
  speedDialItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  speedDialLabel: {
    backgroundColor: '#ffffff',
    color: '#1e293b',
    fontSize: 14,
    fontWeight: 'bold',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 4,
  },

  // ダイヤル内サークルボタン（メインと同じ 60px × 60px！）
  dialCircleBtn: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 6,
  },
  dialCircleIcon: {
    fontSize: 24,
  },

  // ミニFAB（50px × 50px）※将来的に拡張用
  miniFab: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
  },
  miniFabIcon: {
    fontSize: 22,
  },
  // Googleログインボタン
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    height: 46,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
    gap: 10,
  },
  googleIcon: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#4285F4', // Google Blue
  },
  googleBtnText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1e293b',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 8,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#e2e8f0',
  },
  dividerText: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '600',
  },
});