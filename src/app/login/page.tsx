'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { LogIn, Info, Eye, EyeOff, Loader2, AlertTriangle, ExternalLink } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth, useUser } from "@/firebase";
import { initiateEmailSignIn, initiateGoogleSignIn, initiatePasswordReset } from "@/firebase/non-blocking-login";
import { useToast } from "@/hooks/use-toast";
import { Lock, Mail } from "lucide-react";
import { sanitizeInternalRedirect, extractGuestTokenFromRedirect } from "@/lib/safe-redirect";
import { isValidInviteIdFormat } from "@/lib/invite-token";

function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [unauthorizedDomain, setUnauthorizedDomain] = useState<string | null>(null);
  const [isLocked, setIsLocked] = useState(false);
  const [failedCount, setFailedCount] = useState(0);

  const auth = useAuth();
  const { user } = useUser();
  const router = useRouter();
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const rawToken = searchParams.get('token');
  const token = isValidInviteIdFormat(rawToken) ? rawToken : null;
  const safeRedirect = sanitizeInternalRedirect(searchParams.get('redirect'));
  const guestToken = extractGuestTokenFromRedirect(safeRedirect);
  const hasInviteContext = Boolean(token || guestToken);

  const getLockKey = (e: string) => `login_attempts_${e.trim().toLowerCase()}`;

  const checkLockState = (e: string) => {
    if (typeof window === 'undefined' || !e.trim()) {
      setIsLocked(false);
      setFailedCount(0);
      return;
    }
    const key = getLockKey(e);
    const val = localStorage.getItem(key);
    if (val) {
      try {
        const parsed = JSON.parse(val);
        const count = parsed.count || 0;
        setFailedCount(count);
        setIsLocked(count >= 5);
      } catch {
        setIsLocked(false);
        setFailedCount(0);
      }
    } else {
      setIsLocked(false);
      setFailedCount(0);
    }
  };

  useEffect(() => {
    checkLockState(email);
  }, [email]);

  useEffect(() => {
    if (token) {
      localStorage.setItem('pending_invite_token', token);
    }
  }, [token]);

  useEffect(() => {
    if (user && !user.isAnonymous) {
      const storedToken = localStorage.getItem('pending_invite_token');
      const pendingToken = isValidInviteIdFormat(storedToken) ? storedToken : null;

      if (safeRedirect) {
        router.replace(safeRedirect);
      } else if (pendingToken) {
        router.replace(`/?token=${encodeURIComponent(pendingToken)}`);
      } else {
        router.replace('/');
      }
    }
  }, [user, router, safeRedirect]);

  const handleAuthError = (error: any) => {
    if (error.code === 'auth/popup-closed-by-user') {
      setIsLoading(false);
      return;
    }

    console.error(error);
    
    if (error.code === 'auth/unauthorized-domain') {
      setUnauthorizedDomain(window.location.hostname);
      return;
    }

    if (error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
      const key = getLockKey(email);
      const newCount = failedCount + 1;
      setFailedCount(newCount);
      if (email.trim()) {
        localStorage.setItem(key, JSON.stringify({ count: newCount }));
      }

      if (newCount >= 5) {
        setIsLocked(true);
        toast({
          variant: "destructive",
          title: "Conta Bloqueada por Segurança",
          description: "Foram registradas 5 tentativas de senha incorretas. O login foi bloqueado e pode ser liberado por e-mail.",
        });
        return;
      } else {
        toast({
          variant: "destructive",
          title: "Erro de Autenticação",
          description: `E-mail ou senha incorretos. Tentativa ${newCount} de 5.`,
        });
        return;
      }
    }

    let friendlyMessage = `Ocorreu um erro ao tentar entrar. Verifique suas credenciais. (${error.code || error.message || "erro desconhecido"})`;
    if (error.code === 'auth/invalid-email') {
      friendlyMessage = "O formato de e-mail informado é inválido.";
    } else if (error.code === 'auth/too-many-requests') {
      friendlyMessage = "Muitas tentativas sem sucesso. Por favor, aguarde alguns minutos ou redefina sua senha.";
    } else if (error.code === 'auth/network-request-failed') {
      friendlyMessage = "Falha de conexão com a rede. Verifique sua internet e tente novamente.";
    }

    toast({
      variant: "destructive",
      title: "Erro de Autenticação",
      description: friendlyMessage,
    });
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    if (isLocked) {
      toast({
        variant: "destructive",
        title: "Login Bloqueado",
        description: "Esta conta está bloqueada por atingir 5 tentativas incorretas. Utilize a liberação por e-mail.",
      });
      return;
    }

    setIsLoading(true);
    try {
      await initiateEmailSignIn(auth, email, password);
      // Limpa tentativas após sucesso
      if (typeof window !== 'undefined') {
        localStorage.removeItem(getLockKey(email));
      }
    } catch (error) {
      handleAuthError(error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleUnlockViaEmail = async () => {
    if (!email.trim()) {
      toast({
        variant: "destructive",
        description: "Informe o seu e-mail para receber o link de desbloqueio.",
      });
      return;
    }
    setIsLoading(true);
    try {
      await initiatePasswordReset(auth, email);
      if (typeof window !== 'undefined') {
        localStorage.removeItem(getLockKey(email));
      }
      setIsLocked(false);
      setFailedCount(0);
      toast({
        title: "E-mail Enviado!",
        description: `Enviamos as instruções de desbloqueio e redefinição de senha para ${email}.`,
      });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "Erro ao enviar e-mail",
        description: err.message || "Não foi possível enviar o e-mail de redefinição.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (unauthorizedDomain) {
    return (
      <Card className="w-full max-w-lg shadow-2xl border-destructive/20 overflow-hidden">
        <CardHeader className="space-y-2 text-center pb-6 bg-destructive/5 border-b border-destructive/10">
          <div className="flex justify-center mb-2">
            <div className="p-3 bg-destructive/10 rounded-full text-destructive">
              <AlertTriangle className="h-8 w-8" />
            </div>
          </div>
          <CardTitle className="text-xl font-black uppercase tracking-tight text-destructive">
            Domínio Não Autorizado
          </CardTitle>
          <CardDescription className="uppercase text-[10px] font-bold tracking-widest text-muted-foreground">
            Erro do Firebase Authentication (auth/unauthorized-domain)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-6">
          <p className="text-xs text-muted-foreground font-medium leading-relaxed">
            O Firebase rejeitou a tentativa de login porque este domínio não está na lista de domínios autorizados para o seu projeto. Siga os passos simples abaixo para corrigir isso:
          </p>
          
          <div className="space-y-3 bg-muted/40 p-4 rounded-xl border border-border">
            <div className="flex items-start gap-2.5 text-xs">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/20 text-[10px] font-bold text-primary">1</span>
              <div>
                <p className="font-bold uppercase tracking-wider text-[10px] text-foreground">Acesse o Console do Firebase</p>
                <p className="text-muted-foreground text-[11px] mt-0.5">Abra as configurações de Authentication para o seu projeto:</p>
                <a 
                  href="https://console.firebase.google.com/project/studio-8260972664-d38d3/authentication/providers" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline mt-1 bg-primary/10 px-2 py-1.5 rounded"
                >
                  Ir para o Firebase Console <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-xs border-t border-border/60 pt-3">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/20 text-[10px] font-bold text-primary">2</span>
              <div>
                <p className="font-bold uppercase tracking-wider text-[10px] text-foreground">Adicione o Domínio Autorizado</p>
                <p className="text-muted-foreground text-[11px] mt-0.5">Role até a seção <strong className="text-foreground">Domínios autorizados</strong> (Authorized domains), clique em <strong className="text-foreground">Adicionar domínio</strong> (Add domain) e adicione:</p>
                <div className="mt-2 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 bg-background border rounded px-2.5 py-1 font-mono text-[10px]">
                    <span className="select-all text-foreground font-bold">{unauthorizedDomain}</span>
                    <button 
                      onClick={() => {
                        navigator.clipboard.writeText(unauthorizedDomain);
                        toast({ description: "Domínio copiado para a área de transferência!" });
                      }}
                      className="text-[9px] uppercase font-bold text-primary hover:underline"
                    >
                      Copiar
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-xs border-t border-border/60 pt-3">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/20 text-[10px] font-bold text-primary">3</span>
              <div>
                <p className="font-bold uppercase tracking-wider text-[10px] text-foreground">Tente Novamente</p>
                <p className="text-muted-foreground text-[11px] mt-0.5">Depois de adicionar o domínio no console do Firebase, recarregue esta página e tente fazer o login.</p>
              </div>
            </div>
          </div>
        </CardContent>
        <CardFooter className="flex justify-between border-t border-muted bg-neutral-50/50 py-4 px-6">
          <Button 
            variant="outline" 
            size="sm" 
            className="font-bold uppercase tracking-wider text-[10px]" 
            onClick={() => setUnauthorizedDomain(null)}
          >
            Voltar
          </Button>
          <Button 
            size="sm" 
            className="font-bold uppercase tracking-wider text-[10px]" 
            onClick={() => window.location.reload()}
          >
            Recarregar Página
          </Button>
        </CardFooter>
      </Card>
    );
  }

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    try {
      await initiateGoogleSignIn(auth);
    } catch (error) {
      handleAuthError(error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-md shadow-2xl border-primary/10 overflow-hidden">
      <CardHeader className="space-y-2 text-center pb-6">
        <div className="flex justify-center mb-4">
          <div className="rounded-xl overflow-hidden w-[72px] h-[72px] shadow-sm">
            <Image 
              src="/icon.png" 
              alt="Logo" 
              width={72} 
              height={72} 
              className="object-cover w-full h-full" 
              unoptimized 
            />
          </div>
        </div>
        <CardTitle className="text-2xl font-black uppercase tracking-tight">Entrar</CardTitle>
        <CardDescription className="uppercase text-[10px] font-bold tracking-widest text-muted-foreground">
          {hasInviteContext ? "Entre para aceitar seu convite" : "S-28 DIGITAL: GESTÃO INTELIGENTE"}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {hasInviteContext && (
          <div className="p-3 bg-primary/10 rounded-lg flex items-start gap-2 border border-primary/20">
            <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
            <p className="text-[10px] font-bold uppercase leading-tight text-primary">
              Você possui um convite de ajudante. Entre com sua conta para aceitá-lo.
            </p>
          </div>
        )}
        {isLocked && (
          <div className="p-4 bg-destructive/10 rounded-xl border border-destructive/20 space-y-3 text-left">
            <div className="flex items-center gap-2 text-destructive font-black text-xs uppercase">
              <Lock className="h-4 w-4 shrink-0" />
              Acesso Bloqueado (5 Tentativas)
            </div>
            <p className="text-xs text-neutral-700 leading-relaxed font-medium">
              A conta <strong>{email}</strong> foi bloqueada por atingir o limite de 5 tentativas incorretas. Clique abaixo para receber as instruções de desbloqueio por e-mail.
            </p>
            <Button
              type="button"
              onClick={handleUnlockViaEmail}
              disabled={isLoading}
              className="w-full bg-destructive hover:bg-destructive/90 text-white font-bold text-xs uppercase h-10 gap-2 shadow-sm"
            >
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
              {isLoading ? "Enviando..." : "Liberar Acesso por E-mail"}
            </Button>
          </div>
        )}

        <form onSubmit={handleEmailLogin} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-[10px] font-black uppercase tracking-widest ml-1">E-mail</Label>
            <Input 
              id="email" 
              type="email" 
              placeholder="seu@email.com" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required 
              disabled={isLoading}
            />
            {failedCount > 0 && !isLocked && (
              <p className="text-[10px] text-amber-600 font-bold uppercase tracking-wider ml-1">
                Tentativa {failedCount} de 5 antes do bloqueio.
              </p>
            )}
          </div>
          {!isLocked && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-[10px] font-black uppercase tracking-widest ml-1">Senha</Label>
                <Link 
                  href="/forgot-password" 
                  className="text-[10px] font-bold uppercase text-primary hover:underline"
                >
                  Esqueceu a senha?
                </Link>
              </div>
              <div className="relative">
                <Input 
                  id="password" 
                  type={showPassword ? "text" : "password"} 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required={!isLocked}
                  disabled={isLoading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          )}
          {!isLocked && (
            <Button type="submit" className="w-full font-bold uppercase tracking-wider h-11" disabled={isLoading}>
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <LogIn className="mr-2 h-4 w-4" />}
              Entrar
            </Button>
          )}
        </form>
        
        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-muted" />
          </div>
          <div className="relative flex justify-center text-[10px] uppercase font-bold text-muted-foreground">
            <span className="bg-card px-2">Ou continue com</span>
          </div>
        </div>

        <Button 
          variant="outline" 
          className="w-full font-bold uppercase tracking-wider gap-2 h-11 border-primary/20 hover:bg-primary/5" 
          onClick={handleGoogleLogin}
          disabled={isLoading}
        >
          {!isLoading && (
            <svg className="h-4 w-4" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.26.81-.58z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.47 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
          )}
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : "Google"}
        </Button>
      </CardContent>
      <CardFooter className="flex justify-center border-t border-muted/50 bg-neutral-50/50 py-4">
        <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">
          Não tem uma conta?{' '}
          <Link
            href={
              token
                ? `/register?token=${encodeURIComponent(token)}`
                : safeRedirect
                  ? `/register?redirect=${encodeURIComponent(safeRedirect)}`
                  : '/register'
            }
            className="text-primary hover:underline ml-1"
          >
            Cadastre-se
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background/50 p-4">
      <Suspense fallback={
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Iniciando...</p>
        </div>
      }>
        <LoginForm />
      </Suspense>
    </div>
  );
}
