import { useCallback, useEffect, useState } from "react";
import { Repair, EstadoReparacion } from "@/types/repair";
import MobileRepairCard, { FinTrackDot, type FinTrackState } from "./MobileRepairCard";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Eye, Trash2, QrCode, RefreshCw, Pencil, ArrowUpDown } from "lucide-react";

interface RepairTableProps {
  repairs: Repair[];
  onEdit: (repair: Repair) => void;
  onShowQR: (repair: Repair) => void;
  onUpdateStatus: (repair: Repair) => void;
  onReopen: (repair: Repair) => void;
  onDetails: (repair: Repair) => void;
  onDelete: (repair: Repair) => void;
  filterEstado: EstadoReparacion | "TODOS";
  onFilterChange: (f: EstadoReparacion | "TODOS") => void;
  searchQuery?: string;
  filterDate?: string;
  title?: string;
}

const estadoColor: Record<EstadoReparacion, string> = {
  PENDIENTE: "bg-status-pending",
  DIAGNÓSTICO: "bg-status-diagnostic",
  "EN REPARACIÓN": "bg-status-repairing",
  REPARADO: "bg-status-repaired",
  ENTREGADO: "bg-status-delivered",
};

function getProblemSummary(repair: Repair): string {
  if (Array.isArray(repair.problemas) && repair.problemas.length > 0) {
    return repair.problemas.join(", ");
  }
  return repair.detalles || "Sin detalle";
}

/** Lee los pagos y dice, por reparación, si ya llegaron a FinTrack (verde) o falta alguno (rojo). */
function useFinTrackStates(refreshKey: number) {
  const [states, setStates] = useState<Record<string, FinTrackState>>({});
  const load = useCallback(async () => {
    const { data, error } = await supabase.from("repair_payments").select("repair_id,sync_status").eq("is_test", false);
    if (error || !data) return;
    const next: Record<string, FinTrackState> = {};
    for (const p of data) {
      if (p.sync_status !== "synced") next[p.repair_id] = "pending";
      else if (next[p.repair_id] !== "pending") next[p.repair_id] = "synced";
    }
    setStates(next);
  }, []);
  useEffect(() => {
    void load();
  }, [load, refreshKey]);
  useEffect(() => {
    const refresh = () => {
      void load();
    };
    window.addEventListener("focus", refresh);
    const timer = window.setInterval(refresh, 30000);
    return () => {
      window.removeEventListener("focus", refresh);
      window.clearInterval(timer);
    };
  }, [load]);
  return states;
}

function newestFirst(a: Repair, b: Repair): number {
  const ka = a.createdAt || a.fecha || "";
  const kb = b.createdAt || b.fecha || "";
  return kb.localeCompare(ka);
}

const RepairTable = ({
  repairs,
  onEdit,
  onShowQR,
  onUpdateStatus,
  onReopen,
  onDetails,
  onDelete,
  filterEstado,
  onFilterChange,
  searchQuery = "",
  filterDate = "",
  title = "HISTORIAL DE EQUIPOS",
}: RepairTableProps) => {
  const finTrack = useFinTrackStates(repairs.length);
  const byEstado = filterEstado === "TODOS" ? repairs : repairs.filter((r) => r.estado === filterEstado);
  const byDate = filterDate
    ? byEstado.filter((r) => {
        const d = (r.createdAt || r.fecha || "").slice(0, 10);
        return d === filterDate;
      })
    : byEstado;
  const q = searchQuery.trim().toLowerCase();
  const filtered = (
    q
      ? byDate.filter((r) =>
          [r.id, r.cliente, r.telefono, r.consola, r.marca, r.numeroSerie, ...(r.problemas || [])]
            .filter(Boolean)
            .some((v) => String(v).toLowerCase().includes(q)),
        )
      : byDate
  )
    .slice()
    .sort(newestFirst);
  const estados: (EstadoReparacion | "TODOS")[] = [
    "TODOS",
    "PENDIENTE",
    "DIAGNÓSTICO",
    "EN REPARACIÓN",
    "REPARADO",
    "ENTREGADO",
  ];

  return (
    <div className="mt-6">
      <div className="bg-secondary rounded-t-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-primary font-bold text-base md:text-lg">{title}</h2>
      </div>

      {/* Filter pills - scrollable on mobile */}
      <div className="bg-secondary/50 px-4 py-2 overflow-x-auto">
        <div className="flex gap-1.5 min-w-max">
          {estados.map((e) => (
            <button
              key={e}
              onClick={() => onFilterChange(e)}
              className={`text-xs px-3 py-2 rounded-full font-bold transition-colors whitespace-nowrap min-h-[36px] ${
                filterEstado === e
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground active:bg-muted/80"
              }`}
            >
              {e}
            </button>
          ))}
        </div>
      </div>

      {/* Mobile: Card layout */}
      <div className="md:hidden space-y-3 p-3">
        {filtered.map((r) => (
          <MobileRepairCard
            key={r.id}
            repair={r}
            onEdit={onEdit}
            onShowQR={onShowQR}
            onUpdateStatus={onUpdateStatus}
            onReopen={onReopen}
            onDetails={onDetails}
            onDelete={onDelete}
            finTrack={finTrack[r.id] ?? "none"}
          />
        ))}
        {filtered.length === 0 && <div className="py-8 text-center text-muted-foreground">No hay registros</div>}
      </div>

      {/* Desktop: Table layout */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-accent">
              <th className="py-3 px-4 text-accent-foreground font-bold text-left">ID</th>
              <th className="py-3 px-4 text-accent-foreground font-bold text-left">FECHA</th>
              <th className="py-3 px-4 text-accent-foreground font-bold text-left">CLIENTE</th>
              <th className="py-3 px-4 text-accent-foreground font-bold text-left">CONSOLA</th>
              <th className="py-3 px-4 text-accent-foreground font-bold text-left">PROBLEMA</th>
              <th className="py-3 px-4 text-accent-foreground font-bold text-center">ESTADO</th>
              <th className="py-3 px-4 text-accent-foreground font-bold text-center">ACCIONES</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r, i) => {
              const rawDate = r.createdAt || r.fecha || "";
              const fechaDisplay = rawDate
                ? new Date(rawDate).toLocaleDateString("es-PR", { day: "2-digit", month: "short", year: "numeric" })
                : "—";
              return (
              <tr key={r.id} className={`record-highlight ${i % 2 === 0 ? "bg-card" : "bg-muted/30"}`}>
                <td className="py-3 px-4 text-foreground">
                  <span className="inline-flex items-center gap-2">
                    {r.id}
                    <FinTrackDot state={finTrack[r.id] ?? "none"} />
                  </span>
                </td>
                <td className="py-3 px-3 text-foreground whitespace-nowrap text-xs text-muted-foreground">
                  {fechaDisplay}
                </td>
                <td className="py-3 px-4 text-foreground">
                  <Button
                    variant="ghost"
                    className="h-auto p-0 whitespace-normal text-left justify-start"
                    onClick={() => onDetails(r)}
                  >
                    {r.cliente}
                  </Button>
                </td>
                <td className="py-3 px-4 text-foreground">{r.consola}</td>
                <td className="py-3 px-4 text-foreground">{getProblemSummary(r)}</td>
                <td className="py-3 px-4 text-center">
                  <span
                    className={`${estadoColor[r.estado]} text-xs font-bold px-3 py-1 rounded-full text-primary-foreground`}
                  >
                    {r.estado}
                  </span>
                </td>
                <td className="py-3 px-4 text-center">
                  <div className="flex gap-1 justify-center items-center">
                    {/* Ver detalles */}
                    <Button
                      variant="ghost"
                      size="icon"
                      title="Ver detalles"
                      aria-label={`Ver detalles ${r.id}`}
                      className="h-8 w-8 text-muted-foreground hover:text-foreground"
                      onClick={() => onDetails(r)}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    {/* QR */}
                    <Button
                      variant="ghost"
                      size="icon"
                      title="Código QR"
                      aria-label={`QR ${r.id}`}
                      className="h-8 w-8 text-primary hover:text-primary/80"
                      onClick={() => onShowQR(r)}
                    >
                      <QrCode className="h-4 w-4" />
                    </Button>
                    {/* Cambiar estado */}
                    <Button
                      variant="ghost"
                      size="icon"
                      title="Cambiar estado"
                      aria-label={`Cambiar estado ${r.id}`}
                      className="h-8 w-8 text-status-diagnostic hover:text-status-diagnostic/80"
                      onClick={() => onUpdateStatus(r)}
                    >
                      <ArrowUpDown className="h-4 w-4" />
                    </Button>
                    {/* Editar */}
                    <Button
                      variant="ghost"
                      size="icon"
                      title="Editar"
                      aria-label={`Editar ${r.id}`}
                      className="h-8 w-8 text-stat-completed hover:text-stat-completed/80"
                      onClick={() => onEdit(r)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    {/* Eliminar */}
                    <Button
                      variant="ghost"
                      size="icon"
                      title="Eliminar registro"
                      aria-label={`Eliminar ${r.id}`}
                      className="h-8 w-8 text-destructive hover:text-destructive/80"
                      onClick={() => onDelete(r)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                    {/* Reabrir — solo si ENTREGADO */}
                    {r.estado === "ENTREGADO" && (
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Reabrir caso"
                        aria-label={`Reabrir ${r.id}`}
                        className="h-8 w-8 text-status-pending hover:text-status-pending/80"
                        onClick={() => onReopen(r)}
                      >
                        <RefreshCw className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-muted-foreground">
                  No hay registros
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default RepairTable;
