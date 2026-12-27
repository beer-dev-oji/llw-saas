// src/contexts/AuthContext.tsx
import React, { createContext, useContext, useState, useEffect } from 'react';
import { Platform } from 'react-native';
import { Session, User } from '@supabase/supabase-js';
import { supabase } from '../services/supabase';

type AuthContextType = {
    session: Session | null;
    user: User | null;
    loading: boolean;
    isPasswordRecovery: boolean;
    setIsPasswordRecovery: (value: boolean) => void;
    signInWithEmail: (email: string, password: string) => Promise<{ error: any }>;
    signUpWithEmail: (email: string, password: string) => Promise<{ error: any }>;
    signInWithGoogle: () => Promise<{ error: any }>;
    signOut: () => Promise<void>;
    sendPasswordResetEmail: (email: string) => Promise<{ error: any }>;
    updatePassword: (newPassword: string) => Promise<{ error: any }>;
};

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [session, setSession] = useState<Session | null>(null);
    const [loading, setLoading] = useState(true);
    const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);

    useEffect(() => {
        // 1. 初回マウント時にセッション取得
        supabase.auth.getSession().then(({ data: { session } }) => {
            setSession(session);
            setLoading(false);
        });

        // 2. 認証状態の変化（ログイン・ログアウト・パスワードリカバリー）を購読
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
            setSession(session);
            if (event === 'PASSWORD_RECOVERY') {
                setIsPasswordRecovery(true);
            }
        });

        return () => subscription.unsubscribe();
    }, []);

    // --- メール ＆ パスワード ログイン ---
    const signInWithEmail = async (email: string, password: string) => {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        return { error };
    };

    // --- 新規アカウント登録 ---
    const signUpWithEmail = async (email: string, password: string) => {
        const { error } = await supabase.auth.signUp({ email, password });
        return { error };
    };

    // --- Google ソーシャルログイン ---
    const signInWithGoogle = async () => {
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
            return { error };
        } catch (e: any) {
            return { error: e };
        }
    };

    // --- ログアウト ---
    const signOut = async () => {
        setIsPasswordRecovery(false);
        await supabase.auth.signOut();
    };

    // --- パスワードリセット案内メール送信 ---
    const sendPasswordResetEmail = async (email: string) => {
        const redirectTo =
            Platform.OS === 'web' && typeof window !== 'undefined'
                ? `${window.location.origin}/reset-password`
                : undefined;

        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
            redirectTo,
        });
        return { error };
    };

    // --- 新パスワード確定保存 ---
    const updatePassword = async (newPassword: string) => {
        const { error } = await supabase.auth.updateUser({ password: newPassword.trim() });
        if (!error) {
            setIsPasswordRecovery(false);
        }
        return { error };
    };

    return (
        <AuthContext.Provider
            value={{
                session,
                user: session?.user ?? null,
                loading,
                isPasswordRecovery,
                setIsPasswordRecovery,
                signInWithEmail,
                signUpWithEmail,
                signInWithGoogle,
                signOut,
                sendPasswordResetEmail,
                updatePassword,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};

// どこからでも 1行で認証を呼び出せるカスタムフック
export const useAuth = () => useContext(AuthContext);