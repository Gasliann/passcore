import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, BarChart3, Download, RefreshCw } from 'lucide-react';
import { getUserFacingError } from '../lib/errors';
import {
  loadBusinessBranchActivity,
  type BusinessBranchActivity,
} from '../lib/business-report';

interface BusinessInsightsProps {
  businessId: string;
}

export function BusinessInsights({ businessId }: BusinessInsightsProps) {
  const [activity, setActivity] = useState<BusinessBranchActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setActivity(await loadBusinessBranchActivity(businessId));
    } catch (reason) {
      setActivity([]);
      setError(getUserFacingError(reason, 'cargar el informe'));
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void Promise.resolve().then(refresh);
  }, [refresh]);

  const handleExportActivity = async () => {
    setExporting(true);
    setError('');
    try {
      const { createActivityReport } = await import('../lib/excel-report');
      const buffer = await createActivityReport(activity);
      const fileUrl = URL.createObjectURL(new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }));
      const downloadLink = document.createElement('a');
      const now = new Date();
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
    <section id="business-insights" className="surface" aria-label="Informes">
      <div className="dashboard-metrics-header">
        <div className="section-title">
          <BarChart3 aria-hidden="true" />
          <h2>Actividad por sucursal</h2>
        </div>
        <button
          className="secondary-button"
          type="button"
          onClick={() => void refresh()}
          disabled={loading}
        >
          <RefreshCw aria-hidden="true" /> Actualizar
        </button>
        <button
          className="secondary-button"
          type="button"
          onClick={() => void handleExportActivity()}
          disabled={loading || exporting || activity.length === 0}
        >
          <Download aria-hidden="true" />
          {exporting ? 'Preparando Excel…' : 'Descargar Excel'}
        </button>
      </div>
      <p className="muted-copy">Sellos y recompensas registrados desde el inicio del mes.</p>
      {error && (
        <p className="status-message status-error" role="alert">
          <AlertCircle aria-hidden="true" />{error}
        </p>
      )}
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
    </section>
  );
}
