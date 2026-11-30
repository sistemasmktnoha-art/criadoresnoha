import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Copy, Instagram, MessageCircle } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useApp } from "@/context/AppContext";
import type { Campaign } from "@/types";
import { SMART_TEMPLATES, buildContext, renderUserTemplate, whatsappUrl, instagramUrl, briefingBlock } from "@/lib/dmMessages";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  campaign: Campaign;
  ids: string[];
}

const AUTO = "auto";
const PER_PERSON = "per-person";
const NO_BRIEFING = "none";

export function BatchMessagesDialog({ open, onOpenChange, campaign, ids }: Props) {
  const { influencers, coupons, campaigns, messageTemplates } = useApp();
  const [templateId, setTemplateId] = useState(AUTO);
  const [briefingSel, setBriefingSel] = useState(PER_PERSON);
  const briefings = useMemo(() => (campaign.materials || []).filter((m) => m.type === "briefing"), [campaign.materials]);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const userTemplates = useMemo(() => messageTemplates ?? [], [messageTemplates]);

  useEffect(() => { setEdits({}); }, [templateId, briefingSel, open]);

  const rows = useMemo(() => {
    return ids.flatMap((id) => {
      const inf = influencers.find((i) => i.id === id);
      const p = campaign.participants.find((x) => x.influencerId === id);
      if (!inf || !p) return [];
      const ctx = buildContext(inf, campaign, p, coupons, campaigns);
      const waiting = p.contactStatus === "aguardando_retorno";
      const chosen = templateId === AUTO
        ? (waiting ? (p.viaAssessoria ? "smart-assessoria-followup" : (p.waitingChannel ? p.waitingChannel === "whatsapp" : !!inf.whatsapp) ? "smart-followup-whats" : "smart-followup") : (p.viaAssessoria ? "smart-assessoria-convite" : "smart-convite"))
        : templateId;
      const smart = SMART_TEMPLATES.find((t) => t.id === chosen);
      const user = userTemplates.find((t) => t.id === chosen);
      const bId = briefingSel === PER_PERSON ? p.briefingMaterialId : briefingSel === NO_BRIEFING ? undefined : briefingSel;
      const block = briefingBlock(briefings.find((m) => m.id === bId));
      const text = (smart ? smart.render(ctx) : user ? renderUserTemplate(user, ctx) : "") + block;
      return [{ inf, p, ctx, text }];
    });
  }, [ids, influencers, campaign, coupons, campaigns, templateId, userTemplates, briefingSel, briefings]);

  const textOf = (id: string, def: string) => edits[id] ?? def;

  async function copy(text: string) {
    await navigator.clipboard.writeText(text);
    toast({ title: "Mensagem copiada!" });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[88vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Mensagens para {rows.length} participante{rows.length === 1 ? "" : "s"}</DialogTitle>
          <DialogDescription>
            Cada mensagem já vem com o nome, o histórico e o tipo de parceria de cada pessoa. Edite se precisar e copie ou abra a conversa.
          </DialogDescription>
        </DialogHeader>

        <Select value={templateId} onValueChange={setTemplateId}>
          <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={AUTO}>Automático (convite, ou convite de assessoria quando for via assessoria)</SelectItem>
            {SMART_TEMPLATES.map((t) => <SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>)}
            {userTemplates.map((t) => <SelectItem key={t.id} value={t.id}>{t.title} (meu modelo)</SelectItem>)}
          </SelectContent>
        </Select>

        {briefings.length > 0 && (
          <Select value={briefingSel} onValueChange={setBriefingSel}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={PER_PERSON}>Briefing: o escolhido em cada participante</SelectItem>
              <SelectItem value={NO_BRIEFING}>Briefing: nenhum</SelectItem>
              {briefings.map((m) => <SelectItem key={m.id} value={m.id}>Briefing: {m.name} (para todos)</SelectItem>)}
            </SelectContent>
          </Select>
        )}

        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {rows.map(({ inf, p, ctx, text }) => {
            const t = textOf(inf.id, text);
            const useAss = !!p.viaAssessoria && !!inf.assessoriaWhatsapp;
            const wa = whatsappUrl(useAss ? inf.assessoriaWhatsapp : (inf.whatsapp || inf.contact), t);
            return (
              <div key={inf.id} className="rounded-md border p-2.5 space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-medium">{inf.name}</span>
                  <Badge variant={ctx.scenario === "recorrente" ? "default" : "secondary"} className="text-[10px]">
                    {ctx.scenario === "recorrente" ? "Já trabalhamos" : "Primeiro contato"}
                  </Badge>
                  {p.viaAssessoria && (
                    <Badge variant="outline" className="text-[10px]">
                      Via assessoria{useAss ? `: ${inf.assessoriaNome || "WhatsApp da assessoria"}` : ""}
                    </Badge>
                  )}
                </div>
                <Textarea
                  value={t}
                  onChange={(e) => setEdits((prev) => ({ ...prev, [inf.id]: e.target.value }))}
                  rows={6}
                  className="text-xs"
                />
                <div className="flex flex-wrap justify-end gap-1.5">
                  <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => copy(t)}>
                    <Copy className="h-3 w-3" /> Copiar
                  </Button>
                  <Button size="sm" variant="outline" className="h-7 text-xs gap-1" asChild>
                    <a href={instagramUrl(inf)} target="_blank" rel="noreferrer" onClick={() => navigator.clipboard.writeText(t)}>
                      <Instagram className="h-3 w-3" /> Copiar e abrir Instagram
                    </a>
                  </Button>
                  {wa ? (
                    <Button size="sm" className="h-7 text-xs gap-1" asChild>
                      <a href={wa} target="_blank" rel="noreferrer"><MessageCircle className="h-3 w-3" /> WhatsApp</a>
                    </Button>
                  ) : (
                    <Button size="sm" className="h-7 text-xs gap-1" disabled title="Sem WhatsApp cadastrado">
                      <MessageCircle className="h-3 w-3" /> Sem WhatsApp
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
