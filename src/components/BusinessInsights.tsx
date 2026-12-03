import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, BarChart3, Download, Megaphone, Pause, Play, Plus, RefreshCw } from 'lucide-react';
import { getUserFacingError } from '../lib/errors';
import {
  createBusinessCampaign,
  loadBusinessBranchActivity,
  loadBusinessCampaigns,
  setBusinessCampaignStatus,
  type BusinessBranch,
  type BusinessBranchActivity,
  type BusinessCampaign,
} from '../lib/supabase';

interface BusinessInsightsProps {
  businessId: string;
  branches: BusinessBranch[];
  campaignsEnabled: boolean;
}

function localDateTimeValue(date = new Date()) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export function BusinessInsights({
  businessId,
  branches,
  campaignsEnabled,
}: BusinessInsightsProps) {
  const [activity, setActivity] = useState<BusinessBranchActivity[]>([]);
  const [campaigns, setCampaigns] = useState<BusinessCampaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [branchId, setBranchId] = useState('');
  const [startsAt, setStartsAt] = useState(localDateTimeValue);
  const [endsAt, setEndsAt] = useState('');

  const refresh = useCallback(async () => {
    setError('');
    try {
      const [nextActivity, nextCampaigns] = await Promise.all([
        loadBusinessBranchActivity(businessId),
        loadBusinessCampaigns(businessId),
      ]);
      setActivity(nextActivity);
      setCampaigns(nextCampaigns);
    } catch (reason) {
      setError(getUserFacingError(reason, 'cargar los informes y campañas'));
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void Promise.resolve().then(refresh);
  }, [refresh]);

  const handleCreateCampaign = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await createBusinessCampaign({
        businessId,
        branchId: branchId || null,
        title: title.trim(),
        message: message.trim(),
        startsAt: new Date(startsAt).toISOString(),
        endsAt: endsAt ? new Date(endsAt).toISOString() : null,
      });
      setTitle('');
      setMessage('');
      setEndsAt('');
      await refresh();
    } catch (reason) {
      setError(getUserFacingError(reason, 'crear la campaña'));
    } finally {
      setBusy(false);
    }
  };

  const handleCampaignStatus = async (campaign: BusinessCampaign) => {
    setBusy(true);
    setError('');
    try {
      await setBusinessCampaignStatus(
        campaign.id,
        campaign.status === 'active' ? 'paused' : 'active'
      );
      await refresh();
    } catch (reason) {
      setError(getUserFacingError(reason, 'actualizar la campaña'));
    } finally {
      setBusy(false);
    }
  };

  const handleExportActivity = async () => {
    setExporting(true);
    setError('');
    try {
      const { createActivityReport } = await import('../lib/excel-report');
      const buffer = await createActivityReport(activity);
      const now = new Date();
      const fileUrl = URL.createObjectURL(new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }));
      const downloadLink = document.createElement('a');
      const fileMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      downloadLink.href = fileUrl;
      downloadLink.download = `passcore-informe-${fileMonth}.xlsx`;
      document.body.append(downloadLink);
      downloadLink.click();
      downloadLink.remove();
      window.setTimeout(() => URL.revokeObjectURL(fileUrl), 0);
    } catch (reason) {
      setError(getUserFacingError(reason, 'exportar el informe de Excel'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <section id="business-insights" className="dashboard-grid" aria-label="Informes y campañas">
      <div className="surface">
        <div className="dashboard-metrics-header">
          <div className="section-title">
            <BarChart3 aria-hidden="true" />
            <h2>Actividad por sucursal</h2>
          </div>
          <button
            className="secondary-button dashboard-refresh"
            type="button"
            onClick={() => void refresh()}
            disabled={loading || busy}
          >
            <RefreshCw aria-hidden="true" /> Actualizar
          </button>
          <button
            className="secondary-button dashboard-refresh"
            type="button"
            onClick={() => void handleExportActivity()}
            disabled={loading || busy || exporting || activity.length === 0}
          >
            <Download aria-hidden="true" /> {exporting ? 'Preparando Excel…' : 'Descargar Excel'}
          </button>
        </div>
        <p className="muted-copy">Sellos y recompensas registrados desde el inicio del mes.</p>
        {loading ? (
          <p className="status-message status-warning" role="status">Cargando informe…</p>
        ) : (
          <div className="table-responsive">
            <table>
              <thead>
                <tr><th>Sucursal</th><th>Sellos</th><th>Canjes</th></tr>
              </thead>
              <tbody>
                {activity.map((row) => (
                  <tr key={row.branchId}>
                    <th scope="row">{row.branchName}</th>
                    <td>{row.stampsThisMonth.toLocaleString('es-MX')}</td>
                    <td>{row.rewardsThisMonth.toLocaleString('es-MX')}</td>
                  </tr>
                ))}
                {!activity.length && (
                  <tr><td colSpan={3}>Todavía no hay actividad este mes.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="surface">
        <div className="section-title">
          <Megaphone aria-hidden="true" />
          <h2>Campañas</h2>
        </div>
        {!campaignsEnabled ? (
          <p className="status-message status-warning" role="status">
            Las campañas están incluidas en el plan Multi-sucursal.
          </p>
        ) : (
          <>
            <p className="muted-copy">
              Las campañas activas aparecen en el pase web de tus clientes durante su vigencia.
            </p>
            <form className="form-stack form-grid" onSubmit={(event) => void handleCreateCampaign(event)}>
              <div className="form-grid">
                <label className="form-field">
                  <span>Título</span>
                  <input
                    required
                    minLength={2}
                    maxLength={100}
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="Ej. Semana de bienvenida"
                  />
                </label>
                <label className="form-field">
                  <span>Aplicar en</span>
                  <select value={branchId} onChange={(event) => setBranchId(event.target.value)}>
                    <option value="">Todas las sucursales</option>
                    {branches.map((branch) => (
                      <option key={branch.id} value={branch.id}>{branch.name}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="form-field">
                <span>Mensaje para clientes</span>
                <textarea
                  required
                  minLength={2}
                  maxLength={500}
                  rows={3}
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="Describe brevemente la promoción."
                />
              </label>
              <div className="form-grid">
                <label className="form-field">
                  <span>Inicio</span>
                  <input
                    type="datetime-local"
                    required
                    value={startsAt}
                    onChange={(event) => setStartsAt(event.target.value)}
                  />
                </label>
                <label className="form-field">
                  <span>Fin (opcional)</span>
                  <input
                    type="datetime-local"
                    value={endsAt}
                    min={startsAt}
                    onChange={(event) => setEndsAt(event.target.value)}
                  />
                </label>
              </div>
              <button className="secondary-button" type="submit" disabled={busy}>
                <Plus aria-hidden="true" /> Publicar campaña
              </button>
            </form>
            <div className="campaign-list">
              {campaigns.map((campaign) => (
                <article className="surface" key={campaign.id}>
                  <div className="dashboard-metrics-header">
                    <div>
                      <strong>{campaign.title}</strong>
                      <p className="muted-copy">
                        {campaign.branchId
                          ? branches.find((branch) => branch.id === campaign.branchId)?.name ?? 'Sucursal inactiva'
                          : 'Todas las sucursales'}
                        {' · '}
                        {campaign.status === 'active' ? 'Activa' : campaign.status === 'paused' ? 'Pausada' : 'Finalizada'}
                      </p>
                    </div>
                    {campaign.status !== 'ended' && (
                      <button
                        className="text-link"
                        type="button"
                        onClick={() => void handleCampaignStatus(campaign)}
                        disabled={busy}
                      >
                        {campaign.status === 'active'
                          ? <><Pause aria-hidden="true" /> Pausar</>
                          : <><Play aria-hidden="true" /> Activar</>}
                      </button>
                    )}
                  </div>
                  <p>{campaign.message}</p>
                </article>
              ))}
              {!campaigns.length && <p className="muted-copy">Aún no has creado campañas.</p>}
            </div>
          </>
        )}
        {error && <p className="status-message status-error" role="alert"><AlertCircle aria-hidden="true" />{error}</p>}
      </div>
    </section>
  );
}
