'use client';

import React, { useState, useRef } from 'react';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription 
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  Copy, 
  Check, 
  QrCode, 
  ExternalLink, 
  Download, 
  Printer, 
  Share2, 
  Info,
  Layers,
  Image as ImageIcon
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { QRCodeCanvas } from "qrcode.react";

interface PosterShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  slug?: string;
  congregationName?: string;
  totalPosters: number;
}

export function PosterShareModal({
  isOpen,
  onClose,
  userId,
  slug,
  congregationName,
  totalPosters,
}: PosterShareModalProps) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const qrCanvasRef = useRef<HTMLDivElement>(null);

  // Gera o link público absoluto usando slug opaco (com fallback para userId)
  const rawOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const origin = rawOrigin.includes('localhost') || rawOrigin.startsWith('capacitor:') ? 'https://s-28-digital.vercel.app' : rawOrigin;
  const publicUrl = `${origin}/posters/public/${slug || userId}`;

  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(publicUrl);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = publicUrl;
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      setCopied(true);
      toast({
        title: "Link Copiado!",
        description: "O link público de visualização foi copiado para sua área de transferência.",
      });
      setTimeout(() => setCopied(false), 2500);
    } catch (err) {
      console.error('Falha ao copiar:', err);
      toast({
        title: "Não foi possível copiar",
        description: "Por favor, selecione e copie o link manualmente.",
        variant: "destructive",
      });
    }
  };

  const handleDownloadQrCode = () => {
    if (!qrCanvasRef.current) return;
    const canvas = qrCanvasRef.current.querySelector('canvas');
    if (!canvas) {
      toast({
        title: "Erro ao gerar imagem",
        description: "O QR Code ainda está sendo renderizado.",
        variant: "destructive",
      });
      return;
    }

    try {
      const imageUrl = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      const safeName = (congregationName || 'publico')
        .toLowerCase()
        .replace(/[^a-z0-9]/gi, '-');
      link.download = `qrcode-cartazes-${safeName}.png`;
      link.href = imageUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast({
        title: "QR Code Baixado!",
        description: "A imagem do QR Code foi salva em seu dispositivo.",
      });
    } catch (err) {
      console.error('Erro ao baixar QR code:', err);
      toast({
        title: "Erro ao exportar",
        description: "Não foi possível gerar a imagem para download.",
        variant: "destructive",
      });
    }
  };

  const handlePrintPlacard = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast({
        title: "Pop-up Bloqueado",
        description: "Permita pop-ups no navegador para imprimir a folha de cartazes.",
        variant: "destructive",
      });
      return;
    }

    const canvas = qrCanvasRef.current?.querySelector('canvas');
    const qrDataUrl = canvas ? canvas.toDataURL("image/png") : '';
    const cong = congregationName ? `Congregação ${congregationName}` : 'Testemunho Público';

    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="pt-BR">
        <head>
          <meta charset="utf-8">
          <title>Placa QR Code - Catálogo de Cartazes</title>
          <style>
            @page {
              size: A4 portrait;
              margin: 0;
            }
            @media print {
              html, body {
                margin: 0;
                padding: 0;
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
              }
              header, footer, nav, a[href] {
                /* Garante que nenhum cabeçalho de URL seja gerado */
                display: none !important;
              }
            }
            * {
              box-sizing: border-box;
            }
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
              color: #1a1a1a;
              margin: 0;
              padding: 40px 20px;
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              min-height: 100vh;
              text-align: center;
              background: #ffffff;
            }
            .card {
              border: 3.5px solid #1e3a8a;
              border-radius: 24px;
              padding: 48px 36px;
              max-width: 520px;
              width: 100%;
              background: #ffffff;
              box-shadow: 0 4px 16px rgba(0,0,0,0.06);
            }
            .header-badge {
              display: inline-block;
              background-color: #1e3a8a;
              color: #ffffff;
              padding: 8px 20px;
              border-radius: 9999px;
              font-size: 13px;
              font-weight: 900;
              letter-spacing: 1.5px;
              text-transform: uppercase;
              margin-bottom: 20px;
            }
            h1 {
              font-size: 28px;
              font-weight: 900;
              margin: 0 0 10px 0;
              color: #0f172a;
              text-transform: uppercase;
              letter-spacing: -0.5px;
            }
            .subtitle {
              font-size: 17px;
              color: #334155;
              font-weight: 700;
              margin: 0 0 28px 0;
            }
            .qr-wrapper {
              background: #ffffff;
              padding: 20px;
              border: 2.5px solid #cbd5e1;
              border-radius: 20px;
              display: inline-block;
              margin: 8px 0 20px 0;
            }
            .qr-wrapper img {
              width: 250px;
              height: 250px;
              display: block;
            }
            .instructions {
              margin-top: 16px;
              font-size: 15px;
              color: #1e293b;
              font-weight: 700;
              line-height: 1.5;
              max-width: 400px;
              margin-left: auto;
              margin-right: auto;
            }
            .footer-note {
              margin-top: 28px;
              font-size: 12px;
              color: #64748b;
              font-weight: 800;
              text-transform: uppercase;
              letter-spacing: 0.8px;
              border-top: 1px solid #e2e8f0;
              padding-top: 16px;
            }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="header-badge">Testemunho Público</div>
            <h1>Catálogo de Cartazes</h1>
            <div class="subtitle">${cong}</div>
            
            <div class="qr-wrapper">
              <img src="${qrDataUrl}" alt="QR Code dos Cartazes" />
            </div>

            <div class="instructions">
              Aponte a câmera do seu celular para ver a lista atualizada de todos os cartazes disponíveis no carrinho e displays.
            </div>

            <div class="footer-note">
              Acesso exclusivo para consulta • Não requer senha
            </div>
          </div>
          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md w-full bg-white rounded-2xl p-0 overflow-hidden border border-neutral-200 shadow-xl max-h-[90vh] flex flex-col">
        {/* Top Header */}
        <div className="bg-primary/5 p-6 border-b border-primary/10 text-left">
          <div className="flex items-center gap-2.5">
            <div className="bg-primary/10 p-2.5 rounded-xl text-primary border border-primary/20 shrink-0">
              <Share2 className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-black uppercase tracking-tight text-foreground font-headline">
                Compartilhar Catálogo de Cartazes
              </DialogTitle>
              <DialogDescription className="text-xs font-bold text-muted-foreground uppercase tracking-wider mt-0.5">
                Link público somente para visualização & QR Code
              </DialogDescription>
            </div>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-left">
          
          {/* Card Informativo com Detalhes da Congregação */}
          <div className="bg-neutral-50 rounded-xl p-3.5 border border-neutral-200/80 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="bg-white p-2 rounded-lg border border-neutral-200 text-neutral-600 shrink-0">
                <ImageIcon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-black uppercase text-foreground truncate">
                  {congregationName ? `Congregação ${congregationName}` : 'Testemunho Público'}
                </p>
                <p className="text-[10px] font-bold text-muted-foreground uppercase">
                  {totalPosters} {totalPosters === 1 ? 'cartaz cadastrado' : 'cartazes cadastrados'}
                </p>
              </div>
            </div>
            <span className="bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase px-2.5 py-1 rounded-full shrink-0">
              Modo Leitura
            </span>
          </div>

          {/* Seção 1: Link Público de Visualização */}
          <div className="space-y-2">
            <Label className="text-xs font-black uppercase tracking-wider text-foreground">
              Link Público de Visualização
            </Label>
            <div className="flex items-center gap-2">
              <Input
                readOnly
                value={publicUrl}
                className="font-mono text-xs h-10 bg-neutral-50 rounded-xl select-all border-neutral-200 text-neutral-700"
                onClick={(e) => (e.target as HTMLInputElement).select()}
              />
              <Button
                type="button"
                onClick={handleCopyLink}
                className="h-10 px-4 rounded-xl font-black uppercase text-xs tracking-wider bg-primary text-primary-foreground hover:bg-primary/90 shrink-0 shadow-xs"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 mr-1 text-emerald-300 stroke-[3]" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 mr-1" />
                    Copiar
                  </>
                )}
              </Button>
            </div>
            <div className="flex items-center justify-between pt-1">
              <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                <Info className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
                <span>Qualquer pessoa com este link pode ver os cartazes sem login.</span>
              </p>
              <a
                href={publicUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[11px] font-black uppercase text-primary hover:underline flex items-center gap-1 shrink-0"
              >
                <span>Testar Link</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>

          {/* Seção 2: QR Code para Escanear */}
          <div className="space-y-3 pt-2 border-t border-neutral-100">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-black uppercase tracking-wider text-foreground flex items-center gap-1.5">
                <QrCode className="h-4 w-4 text-primary" />
                <span>QR Code da Lista Pública</span>
              </Label>
              <span className="text-[10px] font-bold text-muted-foreground uppercase">
                Pronto para Imprimir / Fixar
              </span>
            </div>

            <div className="bg-neutral-50 p-4 rounded-2xl border border-neutral-200/90 flex flex-col items-center justify-center text-center">
              {/* Moldura do QR Code */}
              <div 
                ref={qrCanvasRef}
                className="p-3 bg-white rounded-xl shadow-xs border border-neutral-200/80 inline-flex items-center justify-center"
              >
                <QRCodeCanvas
                  value={publicUrl}
                  size={200}
                  level="H"
                  marginSize={1}
                  imageSettings={{
                    src: "/icon.png",
                    height: 42,
                    width: 42,
                    excavate: true,
                  }}
                />
              </div>

              <p className="text-xs font-bold text-neutral-700 mt-3 max-w-xs leading-snug">
                Aponte a câmera do celular para consultar os cartazes no carrinho ou display
              </p>

              {/* Ações do QR Code */}
              <div className="grid grid-cols-2 gap-2.5 w-full mt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleDownloadQrCode}
                  className="h-10 rounded-xl font-black uppercase text-xs tracking-wider border-neutral-200 hover:bg-neutral-100 text-neutral-700"
                >
                  <Download className="h-3.5 w-3.5 mr-1.5" />
                  Baixar Imagem
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={handlePrintPlacard}
                  className="h-10 rounded-xl font-black uppercase text-xs tracking-wider border-primary/20 text-primary hover:bg-primary/5 hover:border-primary/40"
                >
                  <Printer className="h-3.5 w-3.5 mr-1.5" />
                  Imprimir Placa
                </Button>
              </div>
            </div>
          </div>

          {/* Rodapé explicativo */}
          <div className="bg-blue-50/60 p-3 rounded-xl border border-blue-100 text-[11px] text-blue-800 leading-relaxed">
            <span className="font-bold">Segurança e Privacidade:</span> Os publicadores poderão apenas consultar as capas, códigos, quantidades e estado dos cartazes. Nenhuma permissão de exclusão, edição ou alteração de dados é concedida.
          </div>

        </div>

        {/* Modal Footer */}
        <div className="bg-neutral-50 px-6 py-3.5 border-t border-neutral-100 flex items-center justify-end">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            className="font-black uppercase text-xs tracking-wider text-muted-foreground hover:text-foreground h-9 px-4 rounded-xl"
          >
            Fechar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
