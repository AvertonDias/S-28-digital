'use client';

import React, { useState, useEffect } from 'react';
import { useUser, useFirestore, useDoc, useMemoFirebase, setDocumentNonBlocking } from "@/firebase";
import { doc } from "firebase/firestore";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Home, Save, Loader2, ShieldCheck, FileText } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { TermsAndPrivacyModal } from "@/components/TermsAndPrivacyModal";

/**
 * Componente que verifica se o perfil do usuário possui a congregação e o aceite da LGPD.
 * Caso falte algum dos itens, exibe um modal obrigatório.
 */
export function MandatoryProfileCheck() {
  const { user, isUserLoading } = useUser();
  const db = useFirestore();
  const { toast } = useToast();
  
  const [isOpen, setIsOpen] = useState(false);
  const [congregation, setCongregation] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  const userDocRef = useMemoFirebase(() => {
    if (!db || !user || user.isAnonymous) return null;
    return doc(db, 'users', user.uid);
  }, [db, user]);

  const { data: userData, isLoading: isDocLoading } = useDoc(userDocRef);

  const helperInviteRef = useMemoFirebase(() => {
    if (!db || !user || user.isAnonymous) return null;
    return doc(db, 'invites', user.uid);
  }, [db, user]);

  const { data: helperInvite, isLoading: isHelperLoading } = useDoc(helperInviteRef);

  const isHelper = !!helperInvite || !!userData?.ownerId;
  const needsCongregation = !isHelper && (!userData || !userData.congregation);
  const needsTerms = !userData || userData.termsAccepted !== true;

  useEffect(() => {
    if (!isUserLoading && !isDocLoading && !isHelperLoading && user && !user.isAnonymous) {
      const hasPendingToken = typeof window !== 'undefined' && !!localStorage.getItem('pending_invite_token');

      // Se é um ajudante com convite pendente, não bloqueia
      if (hasPendingToken) {
        setIsOpen(false);
        return;
      }

      if (needsCongregation || needsTerms) {
        setIsOpen(true);
      } else {
        setIsOpen(false);
      }
    } else {
      setIsOpen(false);
    }
  }, [user, isUserLoading, userData, isDocLoading, isHelperLoading, needsCongregation, needsTerms]);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !db) return;

    if (needsCongregation && !congregation.trim()) {
      toast({
        variant: "destructive",
        title: "Congregação obrigatória",
        description: "Por favor, informe o nome da sua congregação.",
      });
      return;
    }

    if (needsTerms && !acceptedTerms) {
      toast({
        variant: "destructive",
        title: "Aceite dos Termos Obrigatório",
        description: "Você precisa confirmar que leu e aceita a Política de Privacidade e os Termos de Uso (LGPD).",
      });
      return;
    }

    setIsUpdating(true);
    try {
      const userRef = doc(db, 'users', user.uid);
      const updates: Record<string, any> = {
        id: user.uid,
        email: user.email,
        name: user.displayName || user.email?.split('@')[0] || 'Usuário',
        lastActive: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      if (needsCongregation && congregation.trim()) {
        updates.congregation = congregation.trim();
      }

      if (needsTerms && acceptedTerms) {
        updates.termsAccepted = true;
        updates.termsAcceptedAt = new Date().toISOString();
      }

      const effectiveCongregation = (congregation || userData?.congregation || '').trim();
      const savedUser = await setDocumentNonBlocking(userRef, updates, { merge: true });
      if (!savedUser) {
        return;
      }

      if (!isHelper && effectiveCongregation) {
        const publicMetaRef = doc(db, 'users', user.uid, 'public_meta', 'posters');
        const savedMeta = await setDocumentNonBlocking(publicMetaRef, {
          congregation: effectiveCongregation,
          updatedAt: updates.updatedAt
        }, { merge: true });
        if (!savedMeta) {
          return;
        }
      }

      toast({
        title: "Perfil atualizado!",
        description: "Termos e dados salvos com sucesso.",
      });
      
      setIsOpen(false);
    } catch (error: any) {
      console.error('Erro ao salvar perfil obrigatório:', error);
      toast({
        variant: "destructive",
        title: error?.code === 'permission-denied' ? "Sem permissão para salvar" : "Erro ao salvar",
        description: error?.code === 'permission-denied'
          ? "O servidor recusou a gravação dos seus dados (permission-denied)."
          : "Não foi possível atualizar as informações.",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <Dialog open={isOpen} onOpenChange={() => {}}>
        <DialogContent 
          className="sm:max-w-[420px] p-0 overflow-hidden border-none shadow-2xl bg-white"
          onPointerDownOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
        >
          <DialogHeader className="p-6 bg-primary/5 border-b border-primary/10">
            <div className="flex justify-center mb-2">
              <div className="p-3 bg-primary/10 rounded-full text-primary">
                <ShieldCheck className="h-7 w-7" />
              </div>
            </div>
            <DialogTitle className="text-xl font-black uppercase tracking-tight text-center">
              {needsTerms ? "Atualização de Privacidade (LGPD)" : "Complete seu Cadastro"}
            </DialogTitle>
            <DialogDescription className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground text-center">
              S-28 DIGITAL: GESTÃO INTELIGENTE
            </DialogDescription>
          </DialogHeader>
          
          <form onSubmit={handleUpdate} className="p-6 space-y-5">
            <p className="text-xs font-medium text-neutral-600 leading-relaxed text-center">
              Olá, <strong className="text-foreground">{user?.displayName || 'irmão(ã)'}</strong>! Para continuar utilizando o aplicativo, precisamos que confirme as informações abaixo:
            </p>

            {needsCongregation && (
              <div className="space-y-2 pt-1">
                <Label htmlFor="complete-congregation" className="text-[10px] font-black uppercase tracking-widest ml-1 flex items-center gap-1.5">
                  <Home className="h-3.5 w-3.5 text-primary" /> Nome da Congregação
                </Label>
                <Input 
                  id="complete-congregation" 
                  placeholder="Ex: Central" 
                  value={congregation}
                  onChange={(e) => setCongregation(e.target.value)}
                  required
                  autoComplete="off"
                  className="font-bold uppercase h-11 focus:ring-primary border-neutral-300"
                />
              </div>
            )}

            {needsTerms && (
              <div className="space-y-3 bg-neutral-50 p-4 rounded-xl border border-neutral-200">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-wider text-foreground">
                    Termos LGPD & Privacidade
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowTermsModal(true)}
                    className="text-[10px] font-bold text-primary hover:underline flex items-center gap-1"
                  >
                    <FileText className="h-3 w-3" /> Ler documentos
                  </button>
                </div>

                <div className="flex items-start space-x-3 p-3 rounded-lg bg-white border border-primary/20 shadow-xs">
                  <Checkbox 
                    id="terms-mandatory-check" 
                    checked={acceptedTerms}
                    onCheckedChange={(checked) => setAcceptedTerms(checked === true)}
                    className="mt-0.5 h-5 w-5 rounded-md border-2 border-primary/60 data-[state=checked]:bg-primary data-[state=checked]:border-primary transition-all"
                  />
                  <label 
                    htmlFor="terms-mandatory-check" 
                    className="text-xs text-foreground font-semibold cursor-pointer leading-relaxed"
                  >
                    Declaro que li e aceito os{" "}
                    <button
                      type="button"
                      onClick={() => setShowTermsModal(true)}
                      className="text-primary font-bold underline underline-offset-2 hover:text-primary/80 inline"
                    >
                      Termos de Uso
                    </button>{" "}
                    e a{" "}
                    <button
                      type="button"
                      onClick={() => setShowTermsModal(true)}
                      className="text-primary font-bold underline underline-offset-2 hover:text-primary/80 inline"
                    >
                      Política de Privacidade
                    </button>.
                  </label>
                </div>
              </div>
            )}

            <Button 
              type="submit" 
              disabled={isUpdating || (needsTerms && !acceptedTerms) || (needsCongregation && !congregation.trim())} 
              className="w-full h-12 bg-primary hover:bg-primary/90 font-black uppercase tracking-widest shadow-lg gap-2 mt-2"
            >
              {isUpdating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Concluir e Acessar
            </Button>
          </form>
          
          <div className="bg-neutral-50 p-3 border-t border-neutral-100">
            <p className="text-[8px] font-bold text-muted-foreground uppercase tracking-widest text-center leading-tight">
              Seus dados são mantidos em segurança conforme a LGPD.
            </p>
          </div>
        </DialogContent>
      </Dialog>

      <TermsAndPrivacyModal 
        isOpen={showTermsModal} 
        onClose={() => setShowTermsModal(false)} 
      />
    </>
  );
}
