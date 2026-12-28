'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useFirestore, useUser, useCollection, useMemoFirebase, useDoc } from '@/firebase';
import { collection, doc, query, setDoc, where, writeBatch } from 'firebase/firestore';
import { Copy, Plus, Trash2, Users, LinkIcon, CheckCircle2, AlertTriangle, Share2, MessageCircle, Send, Check } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { useRouter } from 'next/navigation';
import {
  createInviteExpiryTimestamp,
  generateSecureInviteToken,
  getInviteExpiryMs,
  isInviteExpired,
  isStrongInviteToken,
} from '@/lib/invite-token';
import { buildHelperInviteUrl } from '@/lib/public-url';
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

function HelperPresence({ userId }: { userId: string }) {
  const db = useFirestore();
  const userRef = useMemoFirebase(() => {
    if (!db || !userId) return null;
    return doc(db, 'users', userId);
  }, [db, userId]);
  const { data: userData, isLoading } = useDoc(userRef);

  if (isLoading || !userData) return null;

  const lastActive = userData.lastActive ? new Date(userData.lastActive) : null;
  const isOnline = lastActive && (new Date().getTime() - lastActive.getTime() < 120000); // 2 minutos para considerar offline

  return (
    <div className="flex items-center justify-center sm:justify-start gap-1.5 mt-1">
      <div className={cn(
        "h-2 w-2 rounded-full",
        isOnline ? "bg-emerald-500 animate-pulse" : "bg-neutral-300"
      )} />
      <span className="text-[9px] font-black uppercase tracking-tight text-muted-foreground">
        {isOnline ? "Online agora" : (userData.lastActive ? `Visto por último: ${new Date(userData.lastActive).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}` : "Status indisponível")}
      </span>
    </div>
  );
}

function HelperCard({ 
  invite, 
  hasLegacyAuditWarning,
  onShare, 
  onDelete 
}: { 
  invite: any; 
  hasLegacyAuditWarning?: boolean;
  onShare: (id: string) => void; 
  onDelete: (id: string) => void; 
}) {
  const db = useFirestore();
  const isPending = invite.label === 'Aguardando cadastro...' || !invite.helperId;

  const helperUserRef = useMemoFirebase(() => {
    if (!db || isPending || !invite.helperId) return null;
    return doc(db, 'users', invite.helperId);
  }, [db, isPending, invite.helperId]);

  const { data: helperUserData, isLoading: isHelperLoading } = useDoc(helperUserRef);

  if (!isPending && !isHelperLoading && !helperUserData) {
    return null;
  }

  const displayName = (invite.id === invite.helperId && invite.label === invite.ownerName) 
    ? (helperUserData?.name || "Ajudante Conectado") 
    : (helperUserData?.name || invite.helperName || invite.label);

  const expiryMs = getInviteExpiryMs(invite);
  const isLegacyOrExpired = isPending && (!isStrongInviteToken(invite.id) || isInviteExpired(invite));
  const formattedExpiry = expiryMs ? new Date(expiryMs).toLocaleDateString('pt-BR') : null;

  return (
    <Card className="overflow-hidden border-l-4 border-l-primary hover:shadow-md transition-shadow">
      <CardContent className="p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="space-y-1 text-center sm:text-left flex-1">
          <p className={cn(
            "font-black text-sm uppercase flex items-center gap-2 justify-center sm:justify-start",
            isPending ? "text-muted-foreground italic" : "text-foreground"
          )}>
            {displayName}
            {!isPending && <CheckCircle2 className="h-3.5 w-3.5 text-accent" />}
          </p>
          <p className="text-[9px] text-muted-foreground font-bold uppercase tracking-tighter leading-none">
            {isPending ? "Link enviado em" : "Ajudando desde"} {new Date(invite.createdAt || invite.updatedAt || Date.now()).toLocaleDateString('pt-BR')}
            {isPending && formattedExpiry && !isLegacyOrExpired && ` • Expira em ${formattedExpiry}`}
          </p>
          {isLegacyOrExpired && (
            <p className="text-[9px] font-black uppercase text-amber-700 tracking-tight">
              Convite expirado ou antigo — remova e gere um novo
            </p>
          )}
          {!isPending && hasLegacyAuditWarning && (
            <p className="text-[9px] font-black uppercase text-amber-700 tracking-tight">
              Vínculo legado sem token consumido — gere um novo convite antes de publicar as novas regras
            </p>
          )}
          {!isPending && invite.helperId && (
            <HelperPresence userId={invite.helperId} />
          )}
        </div>
        <div className="flex items-center gap-2">
          {isPending ? (
            isLegacyOrExpired ? (
              <div className="bg-amber-50 text-amber-800 text-[9px] font-black uppercase tracking-widest px-3 py-2 rounded-lg border border-amber-200 h-9 flex items-center">
                Expirado
              </div>
            ) : (
              <Button 
                variant="outline" 
                size="sm" 
                className="gap-2 h-9 text-[10px] font-black uppercase tracking-widest bg-white border-primary/30 text-primary hover:bg-primary/10"
                onClick={() => onShare(invite.id)}
              >
                <Share2 className="h-3.5 w-3.5" /> Compartilhar Convite
              </Button>
            )
          ) : (
            <div className="bg-accent/10 text-accent-foreground text-[9px] font-black uppercase tracking-widest px-3 py-2 rounded-lg border border-accent/20 h-9 flex items-center">
              Conectado
            </div>
          )}
          <Button 
            variant="ghost" 
            size="icon" 
            className="h-9 w-9 text-destructive hover:bg-destructive/10 transition-colors"
            onClick={() => onDelete(invite.id)}
            title={isPending ? "Revogar Convite" : "Remover Ajudante"}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function HelpersPage() {
  const { user: currentUser, isUserLoading } = useUser();
  const db = useFirestore();
  const { toast } = useToast();
  const router = useRouter();
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [shareTokenId, setShareTokenId] = useState<string | null>(null);
  const [copiedFull, setCopiedFull] = useState(false);
  const [copiedLinkOnly, setCopiedLinkOnly] = useState(false);

  const helperInviteRef = useMemoFirebase(() => {
    if (!db || !currentUser) return null;
    return doc(db, 'invites', currentUser.uid);
  }, [db, currentUser]);

  const { data: helperInvite, isLoading: isCheckingRole } = useDoc(helperInviteRef);

  const userProfileRef = useMemoFirebase(() => {
    if (!db || !currentUser) return null;
    return doc(db, 'users', currentUser.uid);
  }, [db, currentUser]);

  const { data: userProfile } = useDoc(userProfileRef);

  useEffect(() => {
    if (!isUserLoading && !currentUser) {
      router.push('/login');
    }
    if (!isCheckingRole && helperInvite && helperInvite.ownerId !== currentUser?.uid) {
      // Se eu sou apenas ajudante de outro, não devo ver esta página de gestão
      router.push('/');
    }
  }, [currentUser, isUserLoading, router, helperInvite, isCheckingRole]);

  const invitesQuery = useMemoFirebase(() => {
    if (!db || !currentUser || isCheckingRole) return null;
    if (helperInvite && helperInvite.ownerId !== currentUser.uid) return null;
    return query(collection(db, 'invites'), where('ownerId', '==', currentUser.uid));
  }, [db, currentUser, isCheckingRole, helperInvite]);

  const { data: allInvites } = useCollection(invitesQuery);
  
  // Filtra apenas os convites que eu criei E que não são para mim mesmo (ajudantes externos)
  const myInvites = useMemo(() => {
    if (!allInvites || !currentUser) return [];

    const mine = allInvites.filter(inv => {
      const isMine = inv.ownerId === currentUser.uid;
      const isSelfInviteByTokenId = inv.id === currentUser.uid;
      const isSelfInviteByHelperId = inv.helperId === currentUser.uid;
      return isMine && !isSelfInviteByTokenId && !isSelfInviteByHelperId;
    });

    // DEDUPLICAÇÃO: prioriza o doc do token original quando existir, mantendo vínculos legados
    const map = new Map();
    mine.forEach(inv => {
      const key = inv.helperId || inv.id;
      const existing = map.get(key);
      if (!existing || (inv.id !== inv.helperId)) {
        map.set(key, inv);
      }
    });

    return Array.from(map.values());
  }, [allInvites, currentUser]);

  // Auditoria não destrutiva: identifica vínculos aceitos sem tokenUsed ou sem token consumido correspondente
  const legacyHelperIdsWithoutToken = useMemo(() => {
    const flagged = new Set<string>();
    if (!allInvites || !currentUser) return flagged;

    const docsById = new Map(allInvites.map((inv) => [inv.id, inv]));
    for (const inv of allInvites) {
      if (inv.ownerId !== currentUser.uid || inv.id === currentUser.uid) continue;
      if (inv.id === inv.helperId) {
        const tokenDoc = inv.tokenUsed ? docsById.get(inv.tokenUsed) : null;
        const hasValidConsumedToken = Boolean(
          inv.tokenUsed &&
          tokenDoc &&
          tokenDoc.ownerId === currentUser.uid &&
          tokenDoc.helperId === inv.id
        );
        if (!hasValidConsumedToken) {
          flagged.add(inv.id);
        }
      }
    }
    return flagged;
  }, [allInvites, currentUser]);

  const handleCreateInvite = async () => {
    if (!currentUser || !db) return;

    const tokenId = generateSecureInviteToken();
    const inviteRef = doc(db, 'invites', tokenId);

    try {
      await setDoc(inviteRef, {
        id: tokenId,
        ownerId: currentUser.uid,
        ownerName: currentUser.displayName || currentUser.email?.split('@')[0] || 'Dono',
        ownerCongregation: userProfile?.congregation || '',
        label: 'Aguardando cadastro...',
        status: 'pending',
        createdAt: new Date().toISOString(),
        expiresAt: createInviteExpiryTimestamp(),
      });

      setShareTokenId(tokenId);
      toast({
        title: "Link de acesso gerado!",
        description: "Válido por 7 dias e para uso único. Compartilhe com seu ajudante.",
      });
    } catch (err: any) {
      console.error('Erro ao gerar convite:', err);
      toast({
        variant: "destructive",
        title: err?.code === 'permission-denied' ? "Sem permissão para criar convite" : "Erro ao gerar convite",
        description:
          err?.code === 'permission-denied'
            ? "O servidor recusou a criação do convite (permission-denied). Recarregue a página e tente novamente."
            : "Não foi possível gerar o convite no momento. Verifique sua conexão.",
      });
    }
  };

  const getInviteUrl = (tokenId: string) => {
    return buildHelperInviteUrl(tokenId);
  };

  const getInviteMessage = (tokenId: string) => {
    const url = getInviteUrl(tokenId);
    return `Olá! Estou convidando você para ajudar no gerenciamento do estoque de publicações da congregação através do aplicativo S-28 Digital.\n\nAcesse o link abaixo para aceitar o convite:\n${url}`;
  };

  const handleCopyFullMessage = (tokenId: string) => {
    const msg = getInviteMessage(tokenId);
    navigator.clipboard.writeText(msg);
    setCopiedFull(true);
    setTimeout(() => setCopiedFull(false), 2000);
    toast({
      title: "Convite Copiado!",
      description: "A mensagem completa do convite foi copiada para a área de transferência.",
    });
  };

  const handleCopyLinkOnly = (tokenId: string) => {
    const url = getInviteUrl(tokenId);
    navigator.clipboard.writeText(url);
    setCopiedLinkOnly(true);
    setTimeout(() => setCopiedLinkOnly(false), 2000);
    toast({
      title: "Link Copiado!",
      description: "O link direto foi copiado para a área de transferência.",
    });
  };

  const handleShareWhatsApp = (tokenId: string) => {
    const msg = getInviteMessage(tokenId);
    const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`;
    window.open(whatsappUrl, '_blank');
  };

  const handleNativeShare = async (tokenId: string) => {
    const url = getInviteUrl(tokenId);
    const msg = getInviteMessage(tokenId);
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Convite - S-28 Digital',
          text: msg,
          url: url,
        });
      } catch (err) {
        // Ignora cancelamento pelo usuário
      }
    } else {
      handleCopyFullMessage(tokenId);
    }
  };

  const confirmDelete = async () => {
    if (!db || !deleteConfirmId || !allInvites) return;
    
    const inviteToDelete = allInvites.find(inv => inv.id === deleteConfirmId);
    if (!inviteToDelete) return;

    try {
      const batch = writeBatch(db);
      const deletedIds = new Set<string>();
      const queueDelete = (docId?: string) => {
        if (!docId || deletedIds.has(docId)) return;
        deletedIds.add(docId);
        batch.delete(doc(db, 'invites', docId));
      };

      queueDelete(inviteToDelete.id);
      if (inviteToDelete.tokenUsed) {
        queueDelete(inviteToDelete.tokenUsed);
      }
      if (inviteToDelete.helperId) {
        queueDelete(inviteToDelete.helperId);
        const others = allInvites.filter(
          (i) => i.helperId === inviteToDelete.helperId && i.ownerId === currentUser?.uid
        );
        others.forEach((o) => queueDelete(o.id));
      }

      await batch.commit();
      setDeleteConfirmId(null);
      toast({
        variant: "destructive",
        title: "Ajudante removido",
        description: "O acesso foi totalmente revogado.",
      });
    } catch (err: any) {
      console.error('Erro ao revogar convite/ajudante:', err);
      toast({
        variant: "destructive",
        title: err?.code === 'permission-denied' ? "Sem permissão para remover" : "Erro ao remover ajudante",
        description:
          err?.code === 'permission-denied'
            ? "O servidor bloqueou a remoção (permission-denied). Tente novamente após atualizar o acesso."
            : "Não foi possível revogar o acesso. Verifique sua conexão e tente novamente.",
      });
    }
  };

  if (isUserLoading || isCheckingRole || !currentUser) return null;

  return (
    <div className="min-h-screen bg-neutral-50 pt-24 pb-6 px-6 font-body">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-start">
          <div className="flex items-center gap-2">
            <div className="bg-primary/10 p-2 rounded-lg">
              <Users className="h-5 w-5 text-primary" />
            </div>
            <h1 className="text-xl font-black uppercase tracking-tight font-headline">Gerenciar Ajudantes</h1>
          </div>
        </div>

        <Card className="border-primary/20 shadow-lg bg-white overflow-hidden">
          <CardHeader className="bg-primary/5 border-b border-primary/10">
            <CardTitle className="uppercase text-lg flex items-center gap-2">
              <LinkIcon className="h-5 w-5 text-primary" />
              Novo Convite
            </CardTitle>
            <CardDescription className="text-xs font-bold uppercase tracking-wider text-left text-muted-foreground">
              Gere um link para que outra pessoa ajude a gerenciar o SEU inventário.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            <Button 
              onClick={handleCreateInvite} 
              className="w-full bg-primary hover:bg-primary/90 font-bold uppercase text-xs py-6 shadow-md transition-all active:scale-95 flex items-center justify-center gap-2"
            >
              <Plus className="h-5 w-5" /> Gerar e Compartilhar Convite
            </Button>
          </CardContent>
        </Card>

        {legacyHelperIdsWithoutToken.size > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 text-left">
            <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-xs font-black uppercase text-amber-900">
                Auditoria: vínculo legado sem token único detectado
              </p>
              <p className="text-xs text-amber-800 leading-relaxed">
                Nenhum ajudante foi removido automaticamente. Gere um novo convite para o ajudante sinalizado abaixo antes de publicar as novas regras de uso único no Firestore.
              </p>
            </div>
          </div>
        )}

        <div className="space-y-4">
          <h2 className="text-xs font-black uppercase tracking-[0.2em] text-muted-foreground flex items-center gap-2 px-1">
            Pessoas que ajudam você ({myInvites.length})
          </h2>
          
          {myInvites.length === 0 ? (
            <div className="bg-white p-12 text-center rounded-xl border border-dashed border-neutral-300">
              <Users className="h-12 w-12 text-neutral-200 mx-auto mb-4" />
              <p className="text-neutral-400 font-bold uppercase text-[10px] tracking-widest text-center px-4">
                Ninguém está ajudando você no momento. <br/> Use o botão acima para convidar um irmão.
              </p>
            </div>
          ) : (
            <div className="grid gap-4">
              {myInvites.map((invite) => (
                <HelperCard 
                  key={invite.id} 
                  invite={invite} 
                  hasLegacyAuditWarning={Boolean(invite.helperId && legacyHelperIdsWithoutToken.has(invite.helperId))}
                  onShare={setShareTokenId} 
                  onDelete={setDeleteConfirmId} 
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* MODAL DE COMPARTILHAMENTO DE CONVITE */}
      <Dialog open={!!shareTokenId} onOpenChange={(open) => !open && setShareTokenId(null)}>
        <DialogContent className="sm:max-w-[480px] bg-white border-none shadow-2xl">
          <DialogHeader className="text-left">
            <DialogTitle className="flex items-center gap-2 uppercase font-black text-lg text-foreground">
              <Share2 className="h-5 w-5 text-primary" />
              Compartilhar Convite
            </DialogTitle>
            <DialogDescription className="text-xs font-medium text-muted-foreground">
              Envie a mensagem abaixo para o ajudante para que ele possa se conectar ao seu inventário.
            </DialogDescription>
          </DialogHeader>

          {shareTokenId && (
            <div className="space-y-4 my-2">
              <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-3.5 space-y-2 text-left">
                <span className="text-[10px] font-black uppercase text-muted-foreground tracking-wider block">
                  Mensagem que será enviada:
                </span>
                <p className="text-xs text-neutral-800 font-sans leading-relaxed whitespace-pre-line bg-white p-3 rounded-lg border border-neutral-200 select-all font-normal">
                  {getInviteMessage(shareTokenId)}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <Button 
                  onClick={() => handleShareWhatsApp(shareTokenId)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold uppercase text-xs h-11 shadow flex items-center justify-center gap-2"
                >
                  <MessageCircle className="h-4 w-4" /> WhatsApp
                </Button>

                {typeof navigator !== 'undefined' && 'share' in navigator ? (
                  <Button 
                    onClick={() => handleNativeShare(shareTokenId)}
                    variant="outline"
                    className="border-primary/30 text-primary font-bold uppercase text-xs h-11 flex items-center justify-center gap-2"
                  >
                    <Send className="h-4 w-4" /> Outras Opções
                  </Button>
                ) : (
                  <Button 
                    onClick={() => handleCopyLinkOnly(shareTokenId)}
                    variant="outline"
                    className="border-neutral-300 font-bold uppercase text-xs h-11 flex items-center justify-center gap-2"
                  >
                    {copiedLinkOnly ? <Check className="h-4 w-4 text-emerald-600" /> : <LinkIcon className="h-4 w-4" />}
                    {copiedLinkOnly ? "Link Copiado!" : "Copiar Apenas Link"}
                  </Button>
                )}

                <Button 
                  onClick={() => handleCopyFullMessage(shareTokenId)}
                  variant="secondary"
                  className="col-span-1 sm:col-span-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-bold uppercase text-xs h-11 flex items-center justify-center gap-2"
                >
                  {copiedFull ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                  {copiedFull ? "Mensagem Copiada!" : "Copiar Mensagem Completa"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* CONFIRMAÇÃO DE REMOÇÃO */}
      <AlertDialog open={!!deleteConfirmId} onOpenChange={(open) => !open && setDeleteConfirmId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 uppercase font-black text-destructive text-left">
              <AlertTriangle className="h-5 w-5" />
              Remover Ajudante?
            </AlertDialogTitle>
            <AlertDialogDescription className="font-bold uppercase text-xs leading-relaxed text-left">
              Deseja realmente revogar o acesso deste ajudante? Ele não poderá mais visualizar ou editar o seu inventário.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="font-black uppercase text-[10px] tracking-widest">Cancelar</AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmDelete}
              className="bg-destructive hover:bg-destructive/90 font-black uppercase text-[10px] tracking-widest"
            >
              Sim, Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
