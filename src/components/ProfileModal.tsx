'use client';

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { User as UserIcon, Save, Loader2, CheckCircle2, Home, ShieldCheck, Trash2, AlertTriangle, ExternalLink, Eye, EyeOff, KeyRound } from "lucide-react";
import { useAuth, useUser, useFirestore, setDocumentNonBlocking, useDoc, useMemoFirebase } from "@/firebase";
import { updateProfile, deleteUser, EmailAuthProvider, reauthenticateWithCredential, GoogleAuthProvider, reauthenticateWithPopup } from "firebase/auth";
import { doc, deleteDoc } from "firebase/firestore";
import { useToast } from "@/hooks/use-toast";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { TermsAndPrivacyModal } from "@/components/TermsAndPrivacyModal";
import { useRouter } from "next/navigation";

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ProfileModal({ isOpen, onClose }: ProfileModalProps) {
  const { user } = useUser();
  const auth = useAuth();
  const db = useFirestore();
  const { toast } = useToast();
  const router = useRouter();

  const [name, setName] = useState('');
  const [congregation, setCongregation] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletePasswordInput, setDeletePasswordInput] = useState('');
  const [showDeletePassword, setShowDeletePassword] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const userDocRef = useMemoFirebase(() => {
    if (!db || !user) return null;
    return doc(db, 'users', user.uid);
  }, [db, user]);

  const { data: userData } = useDoc(userDocRef);

  const helperInviteRef = useMemoFirebase(() => {
    if (!db || !user) return null;
    return doc(db, 'invites', user.uid);
  }, [db, user]);

  const { data: helperInvite } = useDoc(helperInviteRef);
  const isHelper = !!helperInvite;
  const isGoogleUser = user?.providerData?.some(p => p.providerId === 'google.com');

  useEffect(() => {
    if (user && isOpen) {
      setName(user.displayName || '');
    }
    if (userData && isOpen) {
      setCongregation(userData.congregation || '');
    }
  }, [user, userData, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      const forceUnlock = () => {
        if (typeof document !== 'undefined') {
          document.body.style.pointerEvents = 'auto';
          document.body.style.overflow = 'auto';
        }
      };
      
      forceUnlock();
      const timer = setTimeout(forceUnlock, 400);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !auth.currentUser || !name.trim()) return;

    setIsUpdating(true);
    try {
      await updateProfile(auth.currentUser, {
        displayName: name
      });

      if (db) {
        const nowIso = new Date().toISOString();
        const userRef = doc(db, 'users', user.uid);
        const savedUser = await setDocumentNonBlocking(userRef, {
          id: user.uid,
          name: name,
          congregation: congregation,
          email: user.email,
          updatedAt: nowIso
        }, { merge: true });

        if (!savedUser) {
          return;
        }

        if (!isHelper) {
          const publicMetaRef = doc(db, 'users', user.uid, 'public_meta', 'posters');
          const savedMeta = await setDocumentNonBlocking(publicMetaRef, {
            congregation: congregation.trim(),
            updatedAt: nowIso
          }, { merge: true });
          if (!savedMeta) {
            return;
          }
        }
      }

      toast({
        title: "Perfil atualizado!",
        description: "Suas informações foram alteradas com sucesso.",
      });
      
      onClose();
    } catch (error: any) {
      console.error('Erro ao atualizar perfil:', error);
      toast({
        variant: "destructive",
        title: error?.code === 'permission-denied' ? "Sem permissão para salvar perfil" : "Erro ao atualizar",
        description: error?.code === 'permission-denied'
          ? "O servidor recusou a atualização do perfil (permission-denied)."
          : "Não foi possível salvar as alterações.",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!user || !auth.currentUser) return;
    
    const isGoogleUser = user.providerData?.some(p => p.providerId === 'google.com');

    if (!isGoogleUser && !deletePasswordInput.trim()) {
      toast({
        variant: "destructive",
        description: 'Por favor, digite sua senha atual para confirmar a exclusão da conta.',
      });
      return;
    }

    setIsDeleting(true);
    try {
      // 1. Reautentica conforme o provedor da conta
      if (isGoogleUser) {
        const provider = new GoogleAuthProvider();
        await reauthenticateWithPopup(auth.currentUser, provider);
      } else if (user.email && deletePasswordInput.trim()) {
        const credential = EmailAuthProvider.credential(user.email, deletePasswordInput);
        await reauthenticateWithCredential(auth.currentUser, credential);
      }

      const uid = user.uid;

      // 2. Exclui documentos do Firestore
      if (db) {
        try {
          await deleteDoc(doc(db, 'users', uid));
          await deleteDoc(doc(db, 'invites', uid));
          if (helperInvite && helperInvite.tokenUsed) {
            await deleteDoc(doc(db, 'invites', helperInvite.tokenUsed)).catch((err) => {
              console.warn("Aviso ao remover token usado na exclusão de conta:", err);
            });
          }
        } catch (e: any) {
          console.error("Erro ao remover documentos Firestore na exclusão de conta:", e);
          if (e?.code === 'permission-denied') {
            toast({
              variant: "destructive",
              title: "Sem permissão ao limpar dados no Firestore",
              description: "Não foi possível remover seus registros no banco (permission-denied). Tente novamente antes de excluir a conta.",
            });
            return;
          }
        }
      }

      // 3. Exclui a conta do Firebase Auth
      await deleteUser(auth.currentUser);

      toast({
        title: "Conta Excluída",
        description: "Sua conta e seus dados foram totalmente excluídos do sistema.",
      });

      setShowDeleteConfirm(false);
      setDeletePasswordInput('');
      onClose();
      router.push('/login');
    } catch (error: any) {
      console.error(error);
      if (error.code === 'auth/popup-closed-by-user') {
        toast({
          variant: "destructive",
          title: "Operação Cancelada",
          description: "A autenticação com o Google foi cancelada antes de ser concluída.",
        });
      } else if (error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
        toast({
          variant: "destructive",
          title: "Senha Incorreta",
          description: "A senha digitada está incorreta. Verifique sua senha e tente novamente.",
        });
      } else if (error.code === 'auth/requires-recent-login') {
        toast({
          variant: "destructive",
          title: "Reautenticação Necessária",
          description: "Por segurança, saia do aplicativo, faça login novamente e tente excluir a conta.",
        });
      } else {
        toast({
          variant: "destructive",
          title: "Erro ao excluir conta",
          description: error.message || "Não foi possível excluir a conta.",
        });
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const termsAcceptedAtDate = userData?.termsAcceptedAt 
    ? new Date(userData.termsAcceptedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
    : null;

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent 
          className="sm:max-w-[420px] p-0 overflow-hidden border-none shadow-2xl bg-white max-h-[90vh] flex flex-col"
          onOpenAutoFocus={(e) => e.preventDefault()}
          onPointerDownOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
        >
          <DialogHeader className="p-5 bg-primary/5 border-b border-primary/10 shrink-0">
            <div className="flex justify-center mb-3">
              <div className="relative">
                <Avatar className="h-16 w-16 border-4 border-white shadow-xl">
                  <AvatarImage src={user?.photoURL || undefined} alt={user?.displayName || ""} />
                  <AvatarFallback className="bg-white text-primary text-2xl font-black">
                    {user?.displayName?.charAt(0) || user?.email?.charAt(0).toUpperCase() || <UserIcon className="h-8 w-8" />}
                  </AvatarFallback>
                </Avatar>
                <div className="absolute -bottom-1 -right-1 bg-accent p-1.5 rounded-full border-2 border-white shadow-lg">
                  <CheckCircle2 className="h-3.5 w-3.5 text-accent-foreground" />
                </div>
              </div>
            </div>
            <DialogTitle className="text-xl font-black uppercase tracking-tight text-center">Meu Perfil</DialogTitle>
            <DialogDescription className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground text-center">
              Configurações e LGPD
            </DialogDescription>
          </DialogHeader>
          
          <form onSubmit={handleUpdate} className="p-5 space-y-5 overflow-y-auto flex-1 scrollbar-thin">
            {/* Bloco de Status LGPD */}
            <div className="bg-emerald-50/80 border border-emerald-200/80 p-3.5 rounded-xl flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 bg-emerald-500/10 rounded-lg text-emerald-600 shrink-0">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase text-emerald-900 leading-tight">
                    {userData?.termsAccepted ? "Termos LGPD Aceitos" : "Termos LGPD"}
                  </p>
                  <p className="text-[9px] text-emerald-700 font-medium">
                    {termsAcceptedAtDate ? `Aceito em: ${termsAcceptedAtDate}` : "Conforme Lei Nº 13.709/2018"}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowTermsModal(true)}
                className="text-[9px] font-bold uppercase text-emerald-800 border-emerald-300 hover:bg-emerald-100/80 h-7 px-2 shrink-0"
              >
                Ver Termos
              </Button>
            </div>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-[10px] font-black uppercase tracking-widest ml-1 text-muted-foreground">E-mail da Conta</Label>
                <Input 
                  value={user?.email || ''} 
                  disabled 
                  className="bg-neutral-50 border-neutral-200 font-bold text-muted-foreground cursor-not-allowed h-10 text-xs"
                />
              </div>
              
              <div className="space-y-1.5">
                <Label htmlFor="modal-name" className="text-[10px] font-black uppercase tracking-widest ml-1">Nome Completo</Label>
                <Input 
                  id="modal-name" 
                  placeholder="Seu Nome" 
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="font-bold uppercase h-10 focus:ring-primary border-neutral-300 text-xs"
                />
              </div>

              {!isHelper && (
                <div className="space-y-1.5">
                  <Label htmlFor="modal-congregation" className="text-[10px] font-black uppercase tracking-widest ml-1 flex items-center gap-1.5">
                    <Home className="h-3 w-3 text-primary" /> Nome da Congregação
                  </Label>
                  <Input 
                    id="modal-congregation" 
                    placeholder="Ex: Central" 
                    value={congregation}
                    onChange={(e) => setCongregation(e.target.value)}
                    className="font-bold uppercase h-10 focus:ring-primary border-neutral-300 text-xs"
                  />
                </div>
              )}
            </div>
            
            <div className="flex flex-col gap-2 pt-2 border-t border-neutral-100">
              <Button 
                type="submit" 
                disabled={isUpdating || !name.trim()} 
                className="w-full h-11 bg-primary hover:bg-primary/90 font-black uppercase tracking-widest shadow-md gap-2 text-xs"
              >
                {isUpdating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {isUpdating ? "Salvando..." : "Salvar Alterações"}
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={() => setShowDeleteConfirm(true)}
                className="w-full h-9 border-destructive/30 text-destructive hover:bg-destructive/10 font-bold uppercase text-[10px] tracking-wider gap-1.5"
              >
                <Trash2 className="h-3.5 w-3.5" /> Excluir Minha Conta (LGPD)
              </Button>
            </div>
          </form>
          
          <div className="bg-neutral-50 p-3 border-t border-neutral-100 shrink-0">
            <p className="text-[8px] font-bold text-muted-foreground uppercase tracking-widest text-center leading-tight">
              Suas informações são mantidas de acordo com as regras da LGPD.
            </p>
          </div>
        </DialogContent>
      </Dialog>

      <TermsAndPrivacyModal 
        isOpen={showTermsModal}
        onClose={() => setShowTermsModal(false)}
      />

      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent className="sm:max-w-[400px] border-none shadow-2xl">
          <AlertDialogHeader>
            <div className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <AlertDialogTitle className="text-base font-black uppercase">
                Excluir Conta Permanentemente?
              </AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-xs text-neutral-600 leading-relaxed pt-2">
              Esta ação é <strong>irreversível</strong>. Todos os seus dados de cadastro, histórico e permissões serão excluídos definitivamente em conformidade com os seus direitos da LGPD.
              <br /><br />
              {isGoogleUser ? (
                <>Sua conta está conectada via <strong>Google</strong>. Clique no botão abaixo para reautenticar com sua conta Google e confirmar a exclusão.</>
              ) : (
                <>Para confirmar, digite sua <strong>senha atual</strong> abaixo:</>
              )}
            </AlertDialogDescription>
            {!isGoogleUser && (
              <div className="pt-2 space-y-1">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground flex items-center gap-1">
                  <KeyRound className="h-3 w-3 text-destructive" /> Sua Senha Atual
                </Label>
                <div className="relative">
                  <Input
                    type={showDeletePassword ? "text" : "password"}
                    value={deletePasswordInput}
                    onChange={(e) => setDeletePasswordInput(e.target.value)}
                    placeholder="Sua senha atual"
                    className="font-bold text-xs border-destructive/40 focus:ring-destructive pr-9"
                  />
                  <button
                    type="button"
                    onClick={() => setShowDeletePassword(!showDeletePassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showDeletePassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}
          </AlertDialogHeader>
          <AlertDialogFooter className="pt-2">
            <AlertDialogCancel 
              onClick={() => {
                setShowDeleteConfirm(false);
                setDeletePasswordInput('');
              }}
              className="text-xs font-bold uppercase"
            >
              Cancelar
            </AlertDialogCancel>
            <Button
              onClick={handleDeleteAccount}
              disabled={isDeleting || (!isGoogleUser && !deletePasswordInput.trim())}
              className="bg-destructive hover:bg-destructive/90 text-white font-black uppercase text-xs h-10 gap-2"
            >
              {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              {isDeleting ? "Excluindo..." : isGoogleUser ? "Excluir com Google" : "Confirmar Exclusão"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
