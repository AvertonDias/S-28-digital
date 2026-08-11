'use client';

import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ShieldCheck, FileText, ScrollText } from "lucide-react";

interface TermsAndPrivacyModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: 'privacy' | 'terms';
}

export function TermsAndPrivacyModal({ isOpen, onClose, defaultTab = 'privacy' }: TermsAndPrivacyModalProps) {
  const [activeTab, setActiveTab] = useState<'privacy' | 'terms'>(defaultTab);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent 
        className="sm:max-w-[550px] max-h-[85vh] flex flex-col p-0 overflow-hidden border-none shadow-2xl bg-white"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogHeader className="p-5 bg-primary/5 border-b border-primary/10 shrink-0">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-primary" />
            <div>
              <DialogTitle className="text-lg font-black uppercase tracking-tight text-foreground">
                S-28 Digital & LGPD
              </DialogTitle>
              <DialogDescription className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Política de Privacidade e Termos de Uso
              </DialogDescription>
            </div>
          </div>

          <div className="flex gap-2 mt-4 pt-2 border-t border-primary/10">
            <button
              type="button"
              onClick={() => setActiveTab('privacy')}
              className={`flex-1 py-2 px-3 text-[10px] font-black uppercase tracking-wider rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                activeTab === 'privacy' 
                  ? 'bg-primary text-white shadow-sm' 
                  : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
              }`}
            >
              <FileText className="h-3.5 w-3.5" /> Política de Privacidade
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('terms')}
              className={`flex-1 py-2 px-3 text-[10px] font-black uppercase tracking-wider rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                activeTab === 'terms' 
                  ? 'bg-primary text-white shadow-sm' 
                  : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
              }`}
            >
              <ScrollText className="h-3.5 w-3.5" /> Termos de Uso
            </button>
          </div>
        </DialogHeader>

        <div className="p-5 overflow-y-auto flex-1 space-y-4 text-xs text-neutral-700 leading-relaxed scrollbar-thin">
          {activeTab === 'privacy' ? (
            <div className="space-y-3">
              <h3 className="font-black text-sm uppercase text-foreground text-left">
                POLÍTICA DE PRIVACIDADE (LGPD - LEI Nº 13.709/2018)
              </h3>
              <p className="text-left font-normal">
                Esta Política de Privacidade descreve como o aplicativo <strong>S-28 Digital</strong> coleta, utiliza, armazena e protege os dados pessoais de seus usuários, em total conformidade com a Lei Geral de Proteção de Dados (LGPD).
              </p>

              <div className="space-y-2 pt-1 text-left">
                <h4 className="font-bold text-foreground uppercase text-[11px]">1. Quais dados coletamos?</h4>
                <p className="font-normal text-[11px] text-muted-foreground">
                  • <strong>Dados de Identificação:</strong> Nome completo, endereço de e-mail e nome da congregação.<br />
                  • <strong>Dados Operacionais:</strong> Contagens de estoque, histórico de movimentação de publicações e formulários de pedidos S-28/S-60.<br />
                  • <strong>Dados de Acesso:</strong> Registros de data e hora do último acesso para segurança.
                </p>
              </div>

              <div className="space-y-2 pt-1 text-left">
                <h4 className="font-bold text-foreground uppercase text-[11px]">2. Qual a finalidade do tratamento?</h4>
                <p className="font-normal text-[11px] text-muted-foreground">
                  Tratamos seus dados exclusivamente para permitir o funcionamento das ferramentas do sistema S-28 Digital, como a gestão de estoque da congregação, geração de relatórios oficiais e sincronização entre ajudantes autorizados.
                </p>
              </div>

              <div className="space-y-2 pt-1 text-left">
                <h4 className="font-bold text-foreground uppercase text-[11px]">3. Compartilhamento e Segurança</h4>
                <p className="font-normal text-[11px] text-muted-foreground">
                  Seus dados <strong>não são vendidos nem compartilhados</strong> com terceiros para fins comerciais. O armazenamento é realizado em infraestrutura de nuvem segura (Google Cloud / Firebase) com criptografia e controle de acesso restrito.
                </p>
              </div>

              <div className="space-y-2 pt-1 text-left">
                <h4 className="font-bold text-foreground uppercase text-[11px]">4. Seus Direitos como Titular (LGPD)</h4>
                <p className="font-normal text-[11px] text-muted-foreground">
                  Você tem o direito de solicitar a qualquer momento:<br />
                  • Acesso e confirmação dos dados armazenados;<br />
                  • Correção de dados incompletos ou desatualizados;<br />
                  • <strong>Exclusão permanente da sua conta e dados cadastrais.</strong>
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <h3 className="font-black text-sm uppercase text-foreground text-left">
                TERMOS E CONDIÇÕES DE USO
              </h3>
              <p className="text-left font-normal">
                Ao utilizar o aplicativo <strong>S-28 Digital</strong>, você concorda expressamente com os seguintes termos e condições:
              </p>

              <div className="space-y-2 pt-1 text-left">
                <h4 className="font-bold text-foreground uppercase text-[11px]">1. Finalidade do Aplicativo</h4>
                <p className="font-normal text-[11px] text-muted-foreground">
                  O S-28 Digital é uma ferramenta auxiliar criada para facilitar o controle de inventário de publicações nas congregações. O uso é restrito a servos e irmãos autorizados a gerenciar esse estoque.
                </p>
              </div>

              <div className="space-y-2 pt-1 text-left">
                <h4 className="font-bold text-foreground uppercase text-[11px]">2. Responsabilidade sobre as Credenciais</h4>
                <p className="font-normal text-[11px] text-muted-foreground">
                  O usuário é responsável por manter a confidencialidade de sua senha e por todas as atividades realizadas em sua conta. Links de convite de ajudantes só devem ser compartilhados com irmãos de confiança.
                </p>
              </div>

              <div className="space-y-2 pt-1 text-left">
                <h4 className="font-bold text-foreground uppercase text-[11px]">3. Integridade das Informações</h4>
                <p className="font-normal text-[11px] text-muted-foreground">
                  O usuário compromete-se a inserir informações verídicas sobre as contagens de estoque e relatórios de publicações.
                </p>
              </div>

              <div className="space-y-2 pt-1 text-left">
                <h4 className="font-bold text-foreground uppercase text-[11px]">4. Modificação e Exclusão</h4>
                <p className="font-normal text-[11px] text-muted-foreground">
                  O usuário pode encerrar sua conta a qualquer momento através do menu "Meu Perfil", o que acarretará na exclusão irreversível de suas credenciais de acesso.
                </p>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="p-4 bg-neutral-50 border-t border-neutral-200 shrink-0">
          <Button 
            onClick={onClose} 
            className="w-full font-bold uppercase text-xs h-10 tracking-wider"
          >
            Entendido
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
