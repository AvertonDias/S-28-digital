'use client';

import React from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function S60Page() {
  return (
    <div className="min-h-screen bg-neutral-50 pt-24 pb-12 px-4 font-body print:bg-white print:p-0">
      <div className="max-w-4xl mx-auto space-y-8 bg-white p-8 sm:p-12 shadow-sm border border-neutral-200 print:shadow-none print:border-none print:p-4">
        
        {/* Título Principal */}
        <header className="text-center space-y-8 mb-10">
          <h1 className="text-3xl font-bold tracking-tight text-black">
            Lista de publicações a serem descartadas
          </h1>
          
          <div className="text-base text-justify leading-relaxed text-black space-y-4">
            <p>
              Publicações danificadas ou amareladas devem ser jogadas fora. Na tabela abaixo, "jogar 
              fora" significa que vocês podem decidir se devem ou não jogar fora os itens. "Deixar à 
              mostra e depois jogar fora" significa que os itens devem ficar à mostra no balcão de 
              publicações para que os publicadores possam pegar os itens que quiserem. Se depois de 
              um tempo razoável os itens não forem retirados, eles poderão ser jogados fora.
            </p>
          </div>
        </header>

        {/* Seção 1: Publicações Anuais */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-black text-left">Publicações anuais</h2>
          
          <div className="border border-black overflow-hidden">
            <Table className="border-collapse">
              <TableHeader>
                <TableRow className="hover:bg-transparent border-b border-black bg-neutral-50/50">
                  <TableHead className="w-[45%] font-bold text-black text-center border-r border-black h-10 uppercase text-xs">Item</TableHead>
                  <TableHead className="font-bold text-black text-center h-10 uppercase text-xs">O que fazer?</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  { item: <>Anuário das Testemunhas de Jeová (<i>yb</i>)</>, action: "Jogar fora." },
                  { item: <>Convite da Celebração (<i>mi</i>)</>, action: "Depois da Celebração, jogar fora." },
                  { item: <>Convite do congresso (<i>CO-inv</i>)</>, action: "Depois do congresso, jogar fora." },
                  { item: <>Crachá do congresso (<i>bdg-cd</i>)</>, action: "Depois do congresso, jogar fora." },
                  { item: <><i>Examine as Escrituras Diariamente</i> (<i>es</i>)</>, action: "Jogar fora todos os que não são do ano atual." },
                  { item: <><i>Watchtower Library</i> (<i>dvly</i>)</>, action: "Jogar fora todas as versões anteriores à de 2017." },
                ].map((row, i) => (
                  <TableRow key={i} className="hover:bg-transparent border-b border-black last:border-0">
                    <TableCell className="text-black text-left border-r border-black py-2 px-4 text-sm">{row.item}</TableCell>
                    <TableCell className="text-black text-left py-2 px-4 text-sm">{row.action}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>

        {/* Seção 2: Publicações Substituídas */}
        <section className="space-y-4 pt-4">
          <h2 className="text-lg font-bold text-black text-left">Publicações substituídas</h2>
          
          <div className="border border-black overflow-hidden">
            <Table className="border-collapse">
              <TableHeader>
                <TableRow className="hover:bg-transparent border-b border-black bg-neutral-50/50">
                  <TableHead className="w-[45%] font-bold text-black text-center border-r border-black h-10 uppercase text-xs">Item</TableHead>
                  <TableHead className="font-bold text-black text-center h-10 uppercase text-xs">O que fazer?</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  { 
                    item: <><i>Ajuda para o Estudo da Palavra de Deus</i> (<i>sgd</i> e <i>sgdls</i>)</>, 
                    action: <>Se foi substituído pela <i>Tradução do Novo Mundo da Bíblia Sagrada</i> (<i>nwt</i>), deixar à mostra e depois jogar fora.</> 
                  },
                  { 
                    item: <><i>Cantemos a Jeová</i> (<i>sn</i>, <i>snlp</i>, <i>sny</i>, <i>snylp</i> e <i>sny55</i>)</>, 
                    action: <>Se foi substituído por <i>Cante de Coração para Jeová</i> (<i>sjj</i>) de qualquer tamanho, jogar fora.</> 
                  },
                  { 
                    item: <><i>Elementary Bible Teachings</i> (Ensinos Bíblicos Elementares) (<i>et</i>)</>, 
                    action: <>Se foi substituído por 'Vão e Façam Discípulos, Batizando-os' (<i>ds</i>) ou por <i>Organizados para Fazer a Vontade de Jeová</i> (<i>od</i>), picotar e depois jogar fora.</> 
                  },
                  { 
                    item: <><i>Guia de Pesquisa para Testemunhas de Jeová</i> (<i>rsg</i>)</>, 
                    action: "Jogar fora todos os que não são do ano mais recente." 
                  },
                  { 
                    item: <><i>Índice das Publicações da Torre de Vigia</i> (<i>dx</i>)</>, 
                    action: "Jogar fora os índices de um a cinco anos quando são substituídos por um volume maior." 
                  },
                  { 
                    item: <><i>O Maior Homem Que já Viveu</i> (<i>gt</i>)</>, 
                    action: <>Se foi substituído por <i>Jesus — O Caminho, a Verdade e a Vida</i> (<i>jy</i>), jogar fora.</> 
                  },
                  { 
                    item: <><i>Organizados para Fazer a Vontade de Jeová</i> (<i>od</i>)</>, 
                    action: "Se foi substituído pela edição de capa flexível, picotar e depois jogar fora todas as edições de capa dura." 
                  },
                  { 
                    item: <><i>Tradução do Novo Mundo das Escrituras Gregas Cristãs</i> (<i>bi7</i>, <i>bi7ls</i>, <i>nwtgs</i> e <i>nwtgsls</i>)</>, 
                    action: <>Se foi substituída pela <i>Tradução do Novo Mundo da Bíblia Sagrada</i> (<i>nwt</i>) completa, deixar à mostra e depois jogar fora.</> 
                  },
                  { 
                    item: <><i>Uma Introdução à Palavra de Deus</i> (<i>igw</i>)</>, 
                    action: <>Se foi substituído pela <i>Tradução do Novo Mundo da Bíblia Sagrada</i> (<i>nwt</i>), deixar à mostra e depois jogar fora.</> 
                  },
                  { 
                    item: <>'Vão e Façam Discípulos, Batizando-os' (<i>ds</i>)</>, 
                    action: <>Se foi substituído por <i>Organizados para Fazer a Vontade de Jeová</i> (<i>od</i>), picotar e depois jogar fora.</> 
                  },
                ].map((row, i) => (
                  <TableRow key={i} className="hover:bg-transparent border-b border-black last:border-0">
                    <TableCell className="text-black text-left border-r border-black py-3 px-4 text-sm leading-snug">{row.item}</TableCell>
                    <TableCell className="text-black text-left py-3 px-4 text-sm leading-snug">{row.action}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>

        {/* Seção 3: Publicações Diversas */}
        <section className="space-y-4 pt-4">
          <h2 className="text-lg font-bold text-black text-left">Publicações diversas</h2>
          
          <div className="border border-black overflow-hidden">
            <Table className="border-collapse">
              <TableHeader>
                <TableRow className="hover:bg-transparent border-b border-black bg-neutral-50/50">
                  <TableHead className="w-[45%] font-bold text-black text-center border-r border-black h-10 uppercase text-xs">Item</TableHead>
                  <TableHead className="font-bold text-black text-center h-10 uppercase text-xs">O que fazer?</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  { item: <><i>Boas Novas para Pessoas de Todas as Nações</i> (<i>np</i>)</>, action: "Deixar à mostra e depois jogar fora." },
                  { item: <><i>Donativos em Benefício da Obra Mundial do Reino</i> (<i>cp</i>)</>, action: "Deixar à mostra e depois jogar fora." },
                  { item: "Fitas cassete, CDs e fitas de vídeo", action: "Deixar à mostra e depois jogar fora." },
                  { item: <><i>Gostaria de Conhecer a Verdade?</i> (<i>kt</i>)</>, action: "Deixar à mostra e depois jogar fora." },
                  { item: <><i>'Mantenha-se no Amor de Deus'</i> (<i>lv</i> e <i>lvlp</i>)</>, action: "Deixar à mostra e depois jogar fora." },
                  { item: <><i>Mantenha-se Vigilante!</i> (<i>kp</i>)</>, action: "Deixar à mostra e depois jogar fora." },
                  { item: <><i>Meu Livro de Histórias Bíblicas</i> (<i>my</i> e <i>Smy</i>)</>, action: "Jogar fora todas as versões anteriores à de 2004." },
                  { item: <><i>O Que a Bíblia Realmente Ensina?</i> (<i>bh</i> e <i>bhlp</i>)</>, action: "Jogar fora." },
                  { item: <><i>Perguntas para o Estudo de Meu Livro de Histórias Bíblicas</i> (<i>Qmy</i>)</>, action: "Jogar fora." },
                  { 
                    item: (
                      <span className="text-sm leading-tight block">
                        Qualquer publicação publicada antes de 2003, <u>exceto</u>: 
                        <i> Como Ter uma Vida Satisfatória (la)</i>, <i>Aplique-se à Leitura e à Escrita (ay)</i>, 
                        <i> Beneficie-se da Escola do Ministério Teocrático (be)</i>, <i>Elementary Bible Teachings (Ensinos Bíblicos Elementares) (et)</i>, 
                        <i> Como Encontrar o Caminho do Paraíso (rp)</i>, <i>Testemunhas de Jeová — Proclamadores do Reino de Deus (jv)</i>, 
                        <i> Espíritos dos Mortos — Ajudam? Ou Prejudicam? Existem Realmente? (sp)</i>, <i>O Maior Homem Que já Viveu (gt)</i>, 
                        <i> O Caminho para a Vida Eterna — Já o Encontrou? (ol)</i>, <i>O Segredo de Uma Família Feliz (fy)</i>, 
                        <i> O Que Deus Requer de Nós? (rq)</i>, <i>Haverá Algum Dia um Mundo sem Guerra? (wi)</i>, <i>Poderá Ser Amigo de Deus! (gf)</i>
                      </span>
                    ), 
                    action: "Deixar à mostra e depois jogar fora." 
                  },
                  { item: <><i>Revelação — Seu Grandioso Clímax Está Próximo!</i> (<i>re</i> e <i>relp</i>)</>, action: "Jogar fora." },
                  { item: <>Todos os folhetos pequenos, de duas dobras (<i>T-13</i> a <i>T-27</i>)</>, action: "Deixar à mostra e depois jogar fora." },
                ].map((row, i) => (
                  <TableRow key={i} className="hover:bg-transparent border-b border-black last:border-0">
                    <TableCell className="text-black text-left border-r border-black py-2.5 px-4 text-sm leading-snug">{row.item}</TableCell>
                    <TableCell className="text-black text-left py-2.5 px-4 text-sm leading-snug">{row.action}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>

        {/* Rodapé Interno do Documento */}
        <footer className="pt-8 flex justify-between items-end border-t border-neutral-100 print:border-t-0">
          <p className="text-[10px] font-bold text-black uppercase">
            S-60-T 8/24
          </p>
          <p className="text-[10px] font-bold uppercase text-neutral-400 tracking-widest text-center print:hidden">
            S-60 DIGITAL • INSTRUÇÕES PARA OTIMIZAÇÃO DE ESTOQUE
          </p>
        </footer>
      </div>
    </div>
  );
}
