'use client';

import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { login } from '@/app/actions/auth_actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';

function LoginForm() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const redirectTo = searchParams.get('next') || '/dashboard';

    const [email, setEmail] = useState('admin@ledgixpro.local');
    const [password, setPassword] = useState('ChangeMe123!');
    const [error, setError] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setError(null);
        setIsLoading(true);

        try {
            const formData = new FormData();
            formData.set('email', email);
            formData.set('password', password);

            const response = await login(formData);

            if (response.success) {
                router.push(redirectTo);
            } else {
                setError(response.error);
            }
        } catch (err) {
            setError('An unexpected error occurred');
            console.error(err);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Card className="w-full max-w-md">
            <div className="p-6 space-y-6">
                <div className="space-y-2">
                    <h1 className="text-2xl font-bold tracking-tight">Sign In</h1>
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">
                        Enter your credentials to access your account
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {error && (
                        <div className="p-3 text-sm bg-red-50 text-red-900 rounded-md border border-red-200 dark:bg-red-950 dark:text-red-200 dark:border-red-800">
                            {error}
                        </div>
                    )}

                    <div className="space-y-2">
                        <Label htmlFor="email">Email</Label>
                        <Input
                            id="email"
                            type="email"
                            placeholder="you@example.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            disabled={isLoading}
                            required
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="password">Password</Label>
                        <Input
                            id="password"
                            type="password"
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            disabled={isLoading}
                            required
                        />
                    </div>

                    <Button type="submit" className="w-full" disabled={isLoading}>
                        {isLoading ? 'Signing in...' : 'Sign In'}
                    </Button>
                </form>

                <div className="space-y-2 text-sm text-zinc-600 dark:text-zinc-400">
                    <p>Seeded credentials:</p>
                    <p>Admin: admin@ledgixpro.local / ChangeMe123!</p>
                    <p>Maker: maker@ledgixpro.local / ChangeMe123!</p>
                    <p>Checker: checker@ledgixpro.local / ChangeMe123!</p>
                </div>
            </div>
        </Card>
    );
}

export default function LoginPage() {
    return (
        <div className="flex items-center justify-center min-h-screen bg-zinc-50 dark:bg-black px-4">
            <Suspense fallback={<div>Loading...</div>}>
                <LoginForm />
            </Suspense>
        </div>
    );
}
