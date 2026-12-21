'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { UserPlus, Info, Eye, EyeOff, Loader2, AlertTriangle, ExternalLink } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth, useUser, useFirestore, setDocumentNonBlocking } from "@/firebase";
import { initiateEmailSignUp, initiateGoogleSignIn } from "@/firebase/non-blocking-login";
import { doc, getDoc } from "firebase/firestore";
import { useToast } from "@/hooks/use-toast";
import { Checkbox } from "@/components/ui/checkbox";
import { TermsAndPrivacyModal } from "@/components/TermsAndPrivacyModal";
import {
  isInviteClaimedByOther,
  isInviteExpired,
  isStrongInviteToken,
  isValidInviteIdFormat,
} from "@/lib/invite-token";
import { sanitizeInternalRedirect } from "@/lib/safe-redirect";

function RegisterForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [termsModalOpen, setTermsModalOpen] = useState(false);
  const [inviteOwner, setInviteOwner] = useState<string | null>(null);
  const [inviteCongregation, setInviteCongregation] = useState<string | null>(null);
  const [inviteOwnerId, setInviteOwnerId] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [unauthorizedDomain, setUnauthorizedDomain] = useState<string | null>(null);
  
  const auth = useAuth();
  const { user, isUserLoading } = useUser();
  const db = useFirestore();
  const router = useRouter();
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const rawToken = searchParams.get('token');
  const token = isValidInviteIdFormat(rawToken) ? rawToken : null;
  const isLegacyWeakToken = Boolean(token && !isStrongInviteToken(token));
  const safeRedirect = sanitizeInternalRedirect(searchParams.get('redirect'));

  useEffect(() => {
    if (token && isStrongInviteToken(token)) {
      localStorage.setItem('pending_invite_token', token);
    } else if (isLegacyWeakToken) {
      localStorage.removeItem('pending_invite_token');
    }
  }, [token, isLegacyWeakToken]);

  useEffect(() => {
    if (user && !user.isAnonymous && !isUserLoading) {
      const storedToken = localStorage.getItem('pending_invite_token');
      const pendingToken = isStrongInviteToken(storedToken) ? storedToken : null;
      if (safeRedirect) {
        router.replace(safeRedirect);
      } else if (pendingToken) {
        router.replace(`/?token=${encodeURIComponent(pendingToken)}`);
      } else {
        router.replace('/');
      }
    }
  }, [user, isUserLoading, router, safeRedirect]);

  useEffect(() => {
    async function checkInvite() {
      if (token && isStrongInviteToken(token) && db && user && !user.isAnonymous) {
        try {
          const inviteRef = doc(db, 'invites', token);
          const snap = await getDoc(inviteRef);
          if (snap.exists()) {
            const d = snap.data();
            if (!isInviteExpired(d) && !isInviteClaimedByOther(d, user.uid)) {
              setInviteOwner(d.ownerName || null);
              setInviteCongregation(d.ownerCongregation || null);
              setInviteOwnerId(d.ownerId || null);
            }
          }
        } catch (err) {
          console.warn('Não foi possível consultar detalhes do convite:', err);
        }
      }
    }
    checkInvite();
  }, [token, db, user]);

  const handleAuthError = (error: any) => {
    if (error.code === 'auth/popup-closed-by-user') {
      setIsProcessing(false);
      return;
    }
    console.error(error);
    
    if (error.code === 'auth/unauthorized-domain') {
      setUnauthorizedDomain(window.location.hostname);
      return;
    }

    let friendlyMessage = "Ocorreu um erro ao processar sua conta.";
    if (error.code === 'auth/email-already-in-use') {
      friendlyMessage = "Este e-mail já está cadastrado. Faça login ou solicite a redefinição de senha.";
    } else if (error.code === 'auth/invalid-email') {
      friendlyMessage = "O formato do e-mail informado é inválido.";
    } else if (error.code === 'auth/weak-password') {
      friendlyMessage = "A senha informada é fraca. Crie uma senha com pelo menos 6 caracteres.";
    } else if (error.code === 'auth/invalid-credential') {
      friendlyMessage = "Credenciais inválidas. Verifique os dados digitados e tente novamente.";
    } else if (error.code === 'auth/network-request-failed') {
      friendlyMessage = "Falha de conexão com a rede. Verifique sua conexão com a internet.";
    }

    toast({
      variant: "destructive",
      title: "Erro no Cadastro",
      description: friendlyMessage,
    });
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
            O Firebase rejeitou a tentativa de cadastro porque este domínio não está na lista de domínios autorizados para o seu projeto. Siga os passos simples abaixo para corrigir isso:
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
                <p className="text-muted-foreground text-[11px] mt-0.5">Depois de adicionar o domínio no console do Firebase, recarregue esta página e tente fazer o cadastro.</p>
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

  const initializeUserDoc = (uid: string, userEmail: string | null, userName: string) => {
    if (!db) return;
    const userRef = doc(db, 'users', uid);
    const payload: Record<string, any> = {
      id: uid,
      email: userEmail,
      name: userName,
      termsAccepted: true,
      termsAcceptedAt: new Date().toISOString(),
      createdAt: new Date().toISOString()
    };
    if (inviteCongregation) {
      payload.congregation = inviteCongregation;
    }
    if (inviteOwnerId) {
      payload.ownerId = inviteOwnerId;
    }
    setDocumentNonBlocking(userRef, payload, { merge: true });
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!acceptedTerms) {
      toast({ 
        variant: "destructive", 
        title: "Aceite dos Termos Obrigatório",
        description: "Você precisa ler e aceitar os Termos de Uso e a Política de Privacidade (LGPD) para se cadastrar." 
      });
      return;
    }
    if (password !== confirmPassword) {
      toast({ variant: "destructive", description: "As senhas não coincidem!" });
      return;
    }
    setIsProcessing(true);
    try {
      const userCredential = await initiateEmailSignUp(auth, email, password, name);
      initializeUserDoc(userCredential.user.uid, userCredential.user.email, name);
    } catch (error) {
      handleAuthError(error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleGoogleRegister = async () => {
    if (!acceptedTerms) {
      toast({ 
        variant: "destructive", 
        title: "Aceite dos Termos Obrigatório",
        description: "Você precisa marcar o aceite dos Termos de Uso e da Política de Privacidade (LGPD) antes de prosseguir." 
      });
      return;
    }
    setIsProcessing(true);
    try {
      const userCredential = await initiateGoogleSignIn(auth);
      if (userCredential?.user) {
        initializeUserDoc(userCredential.user.uid, userCredential.user.email, userCredential.user.displayName || 'Usuário Google');
      }
    } catch (error) {
      handleAuthError(error);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Card className="w-full max-w-md shadow-2xl border-primary/10">
      <CardHeader className="space-y-2 text-center">
        <div className="flex justify-center mb-2">
          <div className="rounded-xl overflow-hidden w-[64px] h-[64px]">
            <Image src="/icon.png" alt="Logo" width={64} height={64} className="object-cover w-full h-full" unoptimized />
          </div>
        </div>
        <CardTitle className="text-2xl font-black uppercase tracking-tight">
          {(inviteOwner || (token && !isLegacyWeakToken)) ? "Aceitar Convite" : "Criar Conta"}
        </CardTitle>
        <CardDescription className="uppercase text-[10px] font-bold tracking-widest text-muted-foreground">
          {inviteOwner
            ? `Cadastre-se para ajudar ${inviteOwner}`
            : token && !isLegacyWeakToken
              ? "Cadastre-se para conectar sua conta ao inventário compartilhado"
              : "S-28 DIGITAL: GESTÃO INTELIGENTE"}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLegacyWeakToken && (
          <div className="p-3 bg-amber-50 rounded-lg flex items-start gap-2 border border-amber-300">
            <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
            <p className="text-[10px] font-bold uppercase leading-tight text-amber-900">
              Este link de convite é antigo e não aceita novos ajudantes. Peça ao responsável para gerar um novo convite na página Ajudantes.
            </p>
          </div>
        )}
        {(inviteOwner || (token && !isLegacyWeakToken)) && (
          <div className="p-3 bg-primary/10 rounded-lg flex items-start gap-2 border border-primary/20">
            <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
            <p className="text-[10px] font-bold uppercase leading-tight text-primary">
              {inviteOwner ? (
                <>Você foi convidado por <strong>{inviteOwner}</strong>{inviteCongregation ? ` (Congregação ${inviteCongregation})` : ''}. Ao se cadastrar ou fazer login com sua conta, você será conectado ao estoque compartilhado.</>
              ) : (
                <>Você acessou um link de convite. Ao concluir seu cadastro ou fazer login, sua conta será conectada automaticamente ao estoque compartilhado.</>
              )}
            </p>
          </div>
        )}
        
        <form onSubmit={handleRegister} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name" className="text-[10px] font-black uppercase tracking-widest ml-1">Nome Completo</Label>
            <Input 
              id="name" 
              type="text" 
              placeholder="Seu Nome" 
              value={name}
              onChange={(e) => setName(e.target.value)}
              required 
              disabled={isProcessing}
              autoComplete="off"
              className="font-bold uppercase"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email" className="text-[10px] font-black uppercase tracking-widest ml-1">E-mail</Label>
            <Input 
              id="email" 
              type="email" 
              placeholder="seu@email.com" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required 
              disabled={isProcessing}
              autoComplete="off"
              className="font-bold"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password" className="text-[10px] font-black uppercase tracking-widest ml-1">Senha</Label>
            <div className="relative">
              <Input 
                id="password" 
                type={showPassword ? "text" : "password"} 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required 
                disabled={isProcessing}
                className="font-bold"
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
          <div className="space-y-2">
            <Label htmlFor="confirmPassword" className="text-[10px] font-black uppercase tracking-widest ml-1">Confirmar Senha</Label>
            <div className="relative">
              <Input 
                id="confirmPassword" 
                type={showConfirmPassword ? "text" : "password"} 
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required 
                disabled={isProcessing}
                className="font-bold"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-start space-x-3 p-3 rounded-xl bg-muted/40 border border-primary/20 hover:border-primary/40 transition-colors text-left my-1">
            <Checkbox 
              id="terms-checkbox" 
              checked={acceptedTerms}
              onCheckedChange={(checked) => setAcceptedTerms(checked === true)}
              disabled={isProcessing}
              className="mt-0.5 h-5 w-5 rounded-md border-2 border-primary/60 data-[state=checked]:bg-primary data-[state=checked]:border-primary transition-all"
            />
            <div className="grid gap-1 leading-none pt-0.5">
              <label 
                htmlFor="terms-checkbox" 
                className="text-xs text-foreground font-semibold cursor-pointer leading-relaxed"
              >
                Li e concordo com a{" "}
                <button
                  type="button"
                  onClick={() => setTermsModalOpen(true)}
                  className="text-primary font-bold underline underline-offset-2 hover:text-primary/80 inline"
                >
                  Política de Privacidade
                </button>{" "}
                e os{" "}
                <button
                  type="button"
                  onClick={() => setTermsModalOpen(true)}
                  className="text-primary font-bold underline underline-offset-2 hover:text-primary/80 inline"
                >
                  Termos de Uso
                </button>{" "}
                (LGPD).
              </label>
            </div>
          </div>

          <Button 
            type="submit" 
            className="w-full font-bold uppercase tracking-wider h-11"
            disabled={isProcessing}
          >
            {isProcessing ? <Loader2 className="animate-spin h-4 w-4 mr-2" /> : <UserPlus className="mr-2 h-4 w-4" />}
            {isProcessing ? "Finalizando..." : "Finalizar Cadastro"}
          </Button>
        </form>

        <TermsAndPrivacyModal 
          isOpen={termsModalOpen}
          onClose={() => setTermsModalOpen(false)}
        />

        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-muted" />
          </div>
          <div className="relative flex justify-center text-[10px] uppercase font-bold text-muted-foreground">
            <span className="bg-card px-2">Ou use sua conta</span>
          </div>
        </div>

        <Button 
          variant="outline" 
          className="w-full font-bold uppercase tracking-wider gap-2 h-11 border-primary/20 hover:bg-primary/5" 
          onClick={handleGoogleRegister}
          disabled={isProcessing}
        >
          {isProcessing ? <Loader2 className="animate-spin h-4 w-4 mr-2" /> : (
            <svg className="h-4 w-4" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.26.81-.58z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.47 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
          )}
          Google
        </Button>
      </CardContent>
      <CardFooter className="flex justify-center flex-col gap-2">
        <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">
          Já tem uma conta?{' '}
          <Link
            href={
              token && !isLegacyWeakToken
                ? `/login?token=${encodeURIComponent(token)}`
                : safeRedirect
                  ? `/login?redirect=${encodeURIComponent(safeRedirect)}`
                  : "/login"
            }
            className="text-primary hover:underline"
          >
            Entre agora
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}

const LoadingFallback = () => (
  <div className="flex flex-col items-center justify-center gap-4">
    <Loader2 className="h-8 w-8 animate-spin text-primary" />
    <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Iniciando ambiente...</p>
  </div>
);

export default function RegisterPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background/50 p-4">
      <Suspense fallback={<LoadingFallback />}>
        <RegisterForm />
      </Suspense>
    </div>
  );
}
