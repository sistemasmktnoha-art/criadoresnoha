import { useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Download } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "@/hooks/use-toast";
import { useApp } from "@/context/AppContext";
import type { Campaign } from "@/types";
import { buildProposalRows, proposalsToCsv, downloadCsv, brl, fmtDate } from "@/lib/proposals";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  campaign: Campaign;
}

export function exportCampaignProposals(campaign: Campaign, influencers: Parameters<typeof buildProposalRows>[1]) {
  const rows = buildProposalRows(campaign, influencers);
  if (rows.length === 0) {
    toast({ description: "Nenhuma proposta registrada nesta campanha ainda." });
    return;
  }
  const slug = campaign.name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  downloadCsv(`orcamentos-${slug}-${new Date().toISOString().slice(0, 10)}.csv`, proposalsToCsv(campaign.name, rows));
  toast({ title: "Orçamentos exportados", description: `${rows.length} proposta${rows.length === 1 ? "" : "s"} no arquivo (abre no Excel).` });
}

export function ProposalsDialog({ open, onOpenChange, campaign }: Props) {
  const { influencers } = useApp();
  const rows = useMemo(() => buildProposalRows(campaign, influencers), [campaign, influencers]);
  const withValue = rows.filter((r) => r.valor !== undefined);
  const lowest = withValue[0]?.valor;
  const total = withValue.reduce((s, r) => s + (r.valor || 0), 0);
  const avg = withValue.length ? total / withValue.length : undefined;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[88vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Comparar propostas · {campaign.name}</DialogTitle>
          <DialogDescription>
            Ordenadas do menor para o maior valor. O custo por mil seguidores ajuda a comparar perfis de tamanhos diferentes.
            Preencha a ficha da proposta no cartão de cada participante.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge variant="secondary">{rows.length} proposta{rows.length === 1 ? "" : "s"}</Badge>
          <Badge variant="outline">{withValue.length} com valor</Badge>
          {avg !== undefined && <Badge variant="outline">Média: {brl(avg)}</Badge>}
          {withValue.length > 0 && <Badge variant="outline">Soma: {brl(total)}</Badge>}
          <div className="flex-1" />
          <Button size="sm" className="gap-1" onClick={() => exportCampaignProposals(campaign, influencers)}>
            <Download className="h-3.5 w-3.5" /> Exportar orçamentos
          </Button>
        </div>

        {rows.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Nenhuma proposta registrada ainda.</p>
        ) : (
          <div className="overflow-auto rounded-md border">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-muted text-left">
                <tr>
                  <th className="p-2">Creator</th>
                  <th className="p-2">Cidade</th>
                  <th className="p-2 text-right">Seguidores</th>
                  <th className="p-2 text-right">Valor</th>
                  <th className="p-2 text-right">R$/mil seg.</th>
                  <th className="p-2">Formato</th>
                  <th className="p-2">Vídeo por</th>
                  <th className="p-2">Data</th>
                  <th className="p-2">Situação</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.influencerId} className="border-t align-top">
                    <td className="p-2">
                      <Link to={`/influencer/${r.influencerId}`} className="font-medium hover:underline">{r.nome}</Link>
                      <div className="text-muted-foreground">@{r.username}</div>
                    </td>
                    <td className="p-2">{r.cidade || "—"}</td>
                    <td className="p-2 text-right">{r.seguidores ? r.seguidores.toLocaleString("pt-BR") : "—"}</td>
                    <td className={`p-2 text-right font-medium ${r.valor !== undefined && r.valor === lowest ? "text-emerald-700" : ""}`}>
                      {brl(r.valor)}
                    </td>
                    <td className="p-2 text-right">{r.valorPorMil !== undefined ? brl(r.valorPorMil) : "—"}</td>
                    <td className="p-2">{r.formato || "—"}</td>
                    <td className="p-2">{r.videomaker || "—"}</td>
                    <td className="p-2 whitespace-nowrap">{fmtDate(r.data) || "—"}</td>
                    <td className="p-2">{r.situacao}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
