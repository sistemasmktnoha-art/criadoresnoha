import type { Campaign, CampaignParticipant, Influencer, ParticipantProposal } from "@/types";

export const todayIso = () => {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
};

/** Extrai o primeiro valor em reais de um texto livre ("R$ 1.200,50 + permuta", "800", "1,5k"). */
export function parseValor(text?: string): number | undefined {
  if (!text) return undefined;
  const m = text.match(/(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?(?:\.\d+)?)\s*(k|mil)?/i);
  if (!m) return undefined;
  let raw = m[1];
  if (raw.includes(",")) raw = raw.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(raw)) raw = raw.replace(/\./g, "");
  let n = parseFloat(raw);
  if (!isFinite(n)) return undefined;
  if (m[2]) n *= 1000;
  return n > 0 ? n : undefined;
}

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
  valorTexto: string;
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
  if (f && (f.valorTexto || f.valor || f.formato)) return true;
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
      valorTexto: f.valorTexto || (valor !== undefined ? brl(valor) : ""),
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
    "Campanha", "Nome", "Instagram", "Cidade", "Seguidores", "Valor pedido (texto)", "Valor em R$ (número)", "R$ por mil seguidores",
    "Formato", "Data da proposta", "Situação", "Tipo de parceria", "Orçamento (texto)", "Perfil",
  ];
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""').replace(/\r?\n/g, " | ")}"`;
  const lines = rows.map((r) =>
    [
      campaignName, r.nome, `@${r.username}`, r.cidade, r.seguidores, r.valorTexto, num(r.valor), num(r.valorPorMil),
      r.formato, fmtDate(r.data), r.situacao, r.tipo, r.orcamento, r.perfil,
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

/** Texto (HTML) do orçamento gerado a partir da ficha da proposta. Vazio se a ficha não tem conteúdo. */
export function proposalBudgetHtml(pr?: ParticipantProposal): string {
  if (!pr) return "";
  const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const valor = pr.valorTexto || (pr.valor ? brl(pr.valor) : "");
  const parts = [valor && `Valor: ${esc(valor)}`, pr.formato && `Formato: ${esc(pr.formato)}`].filter(Boolean);
  if (!parts.length) return "";
  return `<p data-ficha="1"><strong>Proposta de ${fmtDate(pr.data || todayIso())}:</strong> ${parts.join(" · ")}</p>`;
}
