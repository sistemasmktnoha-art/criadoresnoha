import { Card, CardContent } from "@/components/ui/card";
import type { Campaign } from "@/types";

export function CampaignFunnel({ campaign }: { campaign: Campaign }) {
  const all = (campaign.participants || []).filter((p) => p.selectionStatus !== "nao_aprovado");
  const postedIds = new Set((campaign.contents || []).map((c) => c.influencerId));
  const stages = [
    { label: "Na lista", n: all.length },
    { label: "Convidadas", n: all.filter((p) => p.contactStatus !== "nao_iniciado").length },
    { label: "Responderam", n: all.filter((p) => p.contactStatus === "retornou").length },
    { label: "Toparam", n: all.filter((p) => p.negotiationStatus === "topou").length },
    { label: "Briefing enviado", n: all.filter((p) => p.briefingStatus === "enviado").length },
    { label: "Postaram", n: all.filter((p) => p.materialStatus === "publicado" || postedIds.has(p.influencerId)).length },
  ];
  const top = Math.max(1, stages[0].n);
  const negotiating = all.filter((p) => p.negotiationStatus === "em_negociacao").length;
  const declined = all.filter((p) => p.negotiationStatus === "nao_topou").length;

  return (
    <Card>
      <CardContent className="p-4 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm font-medium">Funil da campanha</p>
          <p className="text-[11px] text-muted-foreground">
            Sem contar as não aprovadas · {negotiating} em negociação · {declined} não toparam
          </p>
        </div>
        <div className="space-y-1.5">
          {stages.map((s, i) => {
            const prev = i === 0 ? null : stages[i - 1].n;
            const pct = prev ? Math.round((s.n / prev) * 100) : null;
            return (
              <div key={s.label} className="flex items-center gap-2 text-xs">
                <span className="w-32 shrink-0 text-muted-foreground">{s.label}</span>
                <div className="relative h-6 flex-1 rounded bg-muted">
                  <div
                    className="h-full rounded bg-primary/70"
                    style={{ width: `${Math.max(s.n > 0 ? 2 : 0, (s.n / top) * 100)}%` }}
                  />
                </div>
                <span className="w-8 text-right font-medium tabular-nums">{s.n}</span>
                <span className="w-24 shrink-0 text-[11px] text-muted-foreground">
                  {pct !== null && prev ? `${pct}% das ${stages[i - 1].label.toLowerCase()}` : ""}
                </span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
