import type { Campaign, CampaignParticipant, Influencer, VideoMaker } from "@/types";

export const VIDEOMAKER_LABEL: Record<VideoMaker, string> = {
  influenciadora: "A própria influenciadora",
  noha: "Equipe Noha",
  terceiro: "Videomaker terceiro",
  a_definir: "A definir",
};

const NEGOTIATION_LABEL: Record<string, string> = {
  pendente: "Pendente",
  em_negociacao: "Em negociação",
  topou: "Topou",
  nao_topou: "Não topou",
};

const TIPO_LABEL: Record<string, string> = {
  permuta: "Permuta",
  pagamento: "Pagamento",
  permuta_e_pagamento: "Permuta e pagamento",
  nao_se_aplica: "Não se aplica",
};

export interface ProposalRow {
  influencerId: string;
  nome: string;
  username: string;
  cidade: string;
  seguidores: number;
  valor?: number;
  valorPorMil?: number;
  formato: string;
  videomaker: string;
  data: string;
  situacao: string;
  tipo: string;
  orcamento: string;
  perfil: string;
}

const stripHtml = (html = "") =>
  html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li)>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();

export function hasProposal(p: CampaignParticipant): boolean {
  const f = p.proposal;
  if (f && (f.valor || f.formato || f.videomaker || f.data)) return true;
  return p.negotiationStatus === "em_negociacao" && stripHtml(p.negotiationBudget || "") !== "";
}

export function buildProposalRows(campaign: Campaign, influencers: Influencer[]): ProposalRow[] {
  const rows: ProposalRow[] = [];
  for (const p of campaign.participants || []) {
    const inf = influencers.find((i) => i.id === p.influencerId);
    if (!inf || !hasProposal(p) || p.selectionStatus === "nao_aprovado") continue;
    const f = p.proposal || {};
    const valor = typeof f.valor === "number" && f.valor > 0 ? f.valor : undefined;
    rows.push({
      influencerId: inf.id,
      nome: inf.name,
      username: (inf.username || "").replace(/^@/, ""),
      cidade: inf.location || "",
      seguidores: inf.followers || 0,
      valor,
      valorPorMil: valor && inf.followers ? (valor / inf.followers) * 1000 : undefined,
      formato: f.formato || "",
      videomaker: f.videomaker ? VIDEOMAKER_LABEL[f.videomaker] : "",
      data: f.data || "",
      situacao: NEGOTIATION_LABEL[p.negotiationStatus] || p.negotiationStatus,
      tipo: p.negotiationType ? TIPO_LABEL[p.negotiationType] || "" : "",
      orcamento: stripHtml(p.negotiationBudget || ""),
      perfil: `https://www.instagram.com/${(inf.username || "").replace(/^@/, "")}/`,
    });
  }
  // menor valor primeiro; sem valor por último
  return rows.sort((a, b) => (a.valor ?? Infinity) - (b.valor ?? Infinity) || a.nome.localeCompare(b.nome));
}

export const brl = (n?: number) =>
  n === undefined ? "—" : n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const fmtDate = (iso: string) => {
  if (!iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}/${y}` : iso;
};

const num = (n?: number) => (n === undefined ? "" : n.toFixed(2).replace(".", ","));

export function proposalsToCsv(campaignName: string, rows: ProposalRow[]): string {
  const head = [
    "Campanha", "Nome", "Instagram", "Cidade", "Seguidores", "Valor pedido (R$)", "R$ por mil seguidores",
    "Formato", "Quem faz o vídeo", "Data da proposta", "Situação", "Tipo de parceria", "Orçamento (texto)", "Perfil",
  ];
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""').replace(/\r?\n/g, " | ")}"`;
  const lines = rows.map((r) =>
    [
      campaignName, r.nome, `@${r.username}`, r.cidade, r.seguidores, num(r.valor), num(r.valorPorMil),
      r.formato, r.videomaker, fmtDate(r.data), r.situacao, r.tipo, r.orcamento, r.perfil,
    ].map(esc).join(";"),
  );
  return "﻿" + [head.map(esc).join(";"), ...lines].join("\r\n");
}

export function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
