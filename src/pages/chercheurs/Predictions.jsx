import React, { startTransition, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Headercitizen from "../../components/Headercitizen";
import Footercitizen from "../../components/Footercitizen";
import { useAppContext } from "../../context/AppContext";
import { predictionApi } from "../../lib/api";

const SUMMARY_METRICS = [
  { key: "pm25_ug_m3", accent: "cyan" },
  { key: "no2_ug_m3", accent: "blue" },
  { key: "pm10_ug_m3", accent: "amber" },
];

const TREND_METRICS = [
  { key: "no2_ug_m3", label: "NO2", stroke: "#2563EB", fill: "rgba(37,99,235,0.12)" },
  { key: "pm25_ug_m3", label: "PM2.5", stroke: "#06B6D4", fill: "rgba(6,182,212,0.12)" },
  { key: "pm10_ug_m3", label: "PM10", stroke: "#F59E0B", fill: "rgba(245,158,11,0.12)" },
];

const TABLE_METRICS = [
  "pm1_ug_m3",
  "pm25_ug_m3",
  "pm10_ug_m3",
  "no2_ug_m3",
  "so2_ug_m3",
  "co_mg_m3",
  "h2s_ug_m3",
  "co2_mg_m3",
];

const HORIZON_OPTIONS = [1, 3, 5, 7];

function getTodayIsoDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = `${now.getMonth() + 1}`.padStart(2, "0");
  const day = `${now.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseIsoDate(isoDate) {
  if (!isoDate) {
    return null;
  }

  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function addDays(isoDate, daysToAdd) {
  const date = parseIsoDate(isoDate);
  if (!date) {
    return "";
  }

  date.setDate(date.getDate() + daysToAdd);
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function minIsoDate(left, right) {
  if (!left) {
    return right || "";
  }

  if (!right) {
    return left;
  }

  return left <= right ? left : right;
}

function clampIsoDate(value, minDate, maxDate) {
  if (!value) {
    return "";
  }

  if (minDate && value < minDate) {
    return minDate;
  }

  if (maxDate && value > maxDate) {
    return maxDate;
  }

  return value;
}

function getMaxFutureDate(coverage) {
  if (!coverage?.forecast_end) {
    return "";
  }

  return minIsoDate(coverage.forecast_end, addDays(getTodayIsoDate(), 7));
}

function getAllowedHorizonDays(selectedDate, coverage) {
  if (!selectedDate || !coverage) {
    return [1];
  }

  const maxFutureDate = getMaxFutureDate(coverage);

  return HORIZON_OPTIONS.filter((days) => {
    if (days === 1) {
      return true;
    }

    return addDays(selectedDate, days - 1) <= maxFutureDate;
  });
}

function getSafeHorizon(selectedDate, requestedHorizon, coverage) {
  const allowedHorizonDays = getAllowedHorizonDays(selectedDate, coverage);
  const parsedHorizon = Number(requestedHorizon);

  if (allowedHorizonDays.includes(parsedHorizon)) {
    return parsedHorizon;
  }

  return 1;
}

function getSafeDate(date, coverage) {
  if (!coverage) {
    return date || "";
  }

  return clampIsoDate(
    date,
    coverage.historical_start,
    getMaxFutureDate(coverage)
  );
}

function formatShortDate(isoDate) {
  const date = parseIsoDate(isoDate);
  if (!date) {
    return isoDate || "--";
  }

  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
  }).format(date);
}

function formatLongDate(isoDate) {
  const date = parseIsoDate(isoDate);
  if (!date) {
    return isoDate || "--";
  }

  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

function formatValue(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "--";
  }

  const absoluteValue = Math.abs(Number(value));
  let maximumFractionDigits = 2;

  if (absoluteValue >= 100) {
    maximumFractionDigits = 0;
  } else if (absoluteValue >= 10) {
    maximumFractionDigits = 1;
  }

  return new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits,
  }).format(Number(value));
}

function getSourceLabel(source) {
  if (source === "observed_reference") {
    return "Reference observée";
  }

  if (source === "forecast") {
    return "Prédiction";
  }

  if (source === "synthetic_history") {
    return "Historique couvert";
  }

  return "Donnée disponible";
}

function getSourceBadgeClass(source) {
  if (source === "observed_reference") {
    return "bg-emerald-100 text-emerald-700";
  }

  if (source === "forecast") {
    return "bg-amber-100 text-amber-700";
  }

  return "bg-slate-200 text-slate-700";
}

function getApiErrorMessage(error) {
  const detailMessage = error?.payload?.details?.message;
  if (detailMessage) {
    return detailMessage;
  }

  const responseMessage = error?.payload?.message;
  if (responseMessage) {
    return responseMessage;
  }

  return error?.message || "Impossible de charger les prédictions.";
}

function getDominantMetric(predictions) {
  if (!predictions) {
    return null;
  }

  const criticalMetrics = TREND_METRICS
    .map((metric) => ({ ...metric, ...predictions[metric.key] }))
    .filter((metric) => metric && metric.value !== undefined && metric.value !== null)
    .sort((left, right) => right.value - left.value);

  return criticalMetrics[0] || null;
}

function FieldShell({ label, children }) {
  return (
    <label className="block">
      <span className="mb-2 block text-[15px] font-semibold text-slate-700">{label}</span>
      {children}
    </label>
  );
}

function MetricCard({ title, value, unit, accent, extra }) {
  const accentClass =
    accent === "cyan"
      ? "text-cyan-500"
      : accent === "amber"
      ? "text-amber-500"
      : "text-[#165AAE]";

  return (
    <div className="rounded-[22px] border border-white/60 bg-white/95 p-3 shadow-[0_18px_45px_-25px_rgba(15,23,42,0.30)] backdrop-blur">
      <p className="text-[12px] font-semibold text-slate-700">{title}</p>
      <div className="mt-2 flex items-end gap-2">
        <h3 className={`text-3xl font-extrabold tracking-tight ${accentClass}`}>{value}</h3>
        <span className="pb-1 text-base font-medium text-slate-500">{unit}</span>
      </div>
      <p className="mt-2 text-sm font-semibold text-slate-500">{extra}</p>
    </div>
  );
}

function buildSmoothPath(points) {
  if (points.length < 2) return '';
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const curr = points[i];
    const next = points[i + 1];
    const cpX = (curr.x + next.x) / 2;
    d += ` C ${cpX} ${curr.y}, ${cpX} ${next.y}, ${next.x} ${next.y}`;
  }
  return d;
}

function TrendChart({ items }) {
  if (!items.length) {
    return (
      <div className="rounded-2xl border border-slate-100 bg-white p-6 text-sm text-slate-400">
        Aucune série disponible pour la plage choisie.
      </div>
    );
  }

  const width = 960;
  const height = 300;
  const padding = { top: 20, right: 24, bottom: 48, left: 60 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const allValues = [];
  TREND_METRICS.forEach((metric) => {
    items.forEach((item) => {
      const value = item?.predictions?.[metric.key]?.value;
      if (value !== null && value !== undefined) allValues.push(Number(value));
    });
  });

  const minValue = Math.min(...allValues, 0);
  const maxValue = Math.max(...allValues, 1);
  const range = maxValue - minValue || 1;
  const xStep = items.length > 1 ? chartWidth / (items.length - 1) : chartWidth / 2;

  const getX = (i) =>
    items.length === 1 ? padding.left + xStep : padding.left + i * xStep;

  const getY = (value) =>
    padding.top + chartHeight - ((Number(value) - minValue) / range) * chartHeight;

  const yAxisValues = Array.from({ length: 5 }, (_, i) => maxValue - (i / 4) * range);
  const bottomY = padding.top + chartHeight;

  return (
    <div className="mt-5 rounded-2xl bg-white border border-slate-100 p-4">
      <div className="overflow-x-auto">
        <div className="min-w-[860px]">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full">
            <defs>
              {TREND_METRICS.map((metric) => (
                <linearGradient key={metric.key} id={`area-${metric.key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={metric.stroke} stopOpacity="0.15" />
                  <stop offset="100%" stopColor={metric.stroke} stopOpacity="0" />
                </linearGradient>
              ))}
            </defs>

            {/* Grid lines + Y labels */}
            {yAxisValues.map((value, i) => {
              const y = padding.top + (chartHeight / 4) * i;
              return (
                <g key={`grid-${i}`}>
                  <line
                    x1={padding.left} y1={y}
                    x2={width - padding.right} y2={y}
                    stroke="#E5E7EB" strokeWidth="0.5"
                  />
                  <text
                    x={padding.left - 10} y={y + 4}
                    fontSize="11" fill="#9CA3AF"
                    textAnchor="end"
                  >
                    {formatValue(value)}
                  </text>
                </g>
              );
            })}

            {/* X baseline */}
            <line
              x1={padding.left} y1={bottomY}
              x2={width - padding.right} y2={bottomY}
              stroke="#E5E7EB" strokeWidth="0.5"
            />

            {/* Series */}
            {TREND_METRICS.map((metric) => {
              const points = items.map((item, i) => ({
                x: getX(i),
                y: getY(item?.predictions?.[metric.key]?.value ?? minValue),
              }));
              const linePath = buildSmoothPath(points);
              const areaPath =
                `${linePath} L ${points.at(-1).x} ${bottomY} L ${points[0].x} ${bottomY} Z`;

              return (
                <g key={metric.key}>
                  <path d={areaPath} fill={`url(#area-${metric.key})`} />
                  <path
                    d={linePath}
                    fill="none"
                    stroke={metric.stroke}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {points.map((pt, i) => (
                    <circle
                      key={i}
                      cx={pt.x} cy={pt.y}
                      r="4"
                      fill="white"
                      stroke={metric.stroke}
                      strokeWidth="2"
                    />
                  ))}
                </g>
              );
            })}

            {/* X labels */}
            {items.map((item, i) => (
              <text
                key={item.date}
                x={getX(i)} y={height - 12}
                textAnchor="middle"
                fontSize="11"
                fill="#9CA3AF"
              >
                {formatShortDate(item.date)}
              </text>
            ))}
          </svg>
        </div>
      </div>
    </div>
  );
}

export default function Predictions() {
  const { showError } = useAppContext();
  const [meta, setMeta] = useState(null);
  const [selectedSite, setSelectedSite] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedHorizon, setSelectedHorizon] = useState("1");
  const [currentPrediction, setCurrentPrediction] = useState(null);
  const [seriesItems, setSeriesItems] = useState([]);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [loadingPrediction, setLoadingPrediction] = useState(false);
  const [pageError, setPageError] = useState("");
  const minSelectableDate = meta?.coverage?.historical_start || "";
  const maxSelectableDate = getMaxFutureDate(meta?.coverage);
  const allowedHorizonDays = getAllowedHorizonDays(selectedDate, meta?.coverage);

  async function loadPredictionData({
    site,
    date,
    horizon,
    metaPayload = meta,
  }) {
    if (!site || !date || !metaPayload?.coverage) {
      return;
    }

    const safeDate = getSafeDate(date, metaPayload.coverage);
    const safeHorizon = getSafeHorizon(safeDate, horizon, metaPayload.coverage);
    const endDate = addDays(safeDate, safeHorizon - 1);

    if (safeDate !== selectedDate) {
      setSelectedDate(safeDate);
    }

    if (String(safeHorizon) !== String(selectedHorizon)) {
      setSelectedHorizon(String(safeHorizon));
    }

    setLoadingPrediction(true);
    setPageError("");

    try {
      const [dailyPayload, seriesPayload] = await Promise.all([
        predictionApi.getDailyPrediction({ site, date: safeDate }),
        predictionApi.getSeriesPrediction({
          site,
          startDate: safeDate,
          endDate,
        }),
      ]);

      startTransition(() => {
        setCurrentPrediction(dailyPayload);
        setSeriesItems(Array.isArray(seriesPayload?.items) ? seriesPayload.items : []);
      });
    } catch (error) {
      const message = getApiErrorMessage(error);
      setCurrentPrediction(null);
      setSeriesItems([]);
      setPageError(message);
      showError(message);
    } finally {
      setLoadingPrediction(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function bootstrapPredictionPage() {
      setLoadingMeta(true);
      setPageError("");

      try {
        const metaPayload = await predictionApi.getMeta();

        if (cancelled) {
          return;
        }

        const availableSites = Array.isArray(metaPayload?.sites) ? metaPayload.sites : [];
        const defaultSite = availableSites[0] || "";
        const defaultDate = getSafeDate(getTodayIsoDate(), metaPayload?.coverage);

        setMeta(metaPayload);
        setSelectedSite(defaultSite);
        setSelectedDate(defaultDate);
        setSelectedHorizon("1");

        if (defaultSite && defaultDate) {
          await loadPredictionData({
            site: defaultSite,
            date: defaultDate,
            horizon: 1,
            metaPayload,
          });
        }
      } catch (error) {
        if (cancelled) {
          return;
        }

        const message = getApiErrorMessage(error);
        setPageError(message);
        showError(message);
      } finally {
        if (!cancelled) {
          setLoadingMeta(false);
        }
      }
    }

    bootstrapPredictionPage();

    return () => {
      cancelled = true;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedDate || !meta?.coverage) {
      return;
    }

    const safeDate = getSafeDate(selectedDate, meta.coverage);
    if (safeDate !== selectedDate) {
      setSelectedDate(safeDate);
      setSelectedHorizon("1");
      return;
    }

    const safeHorizon = getSafeHorizon(selectedDate, selectedHorizon, meta.coverage);
    if (String(safeHorizon) !== String(selectedHorizon)) {
      setSelectedHorizon(String(safeHorizon));
    }
  }, [meta, selectedDate, selectedHorizon]);

  const selectedSiteMeta = currentPrediction?.site || null;
  const selectedPredictions = currentPrediction?.predictions || {};
  const dominantMetric = getDominantMetric(selectedPredictions);
  const currentSourceLabel = getSourceLabel(currentPrediction?.source);
  const endDateLabel = seriesItems.length ? seriesItems[seriesItems.length - 1].date : selectedDate;

  function handleDateChange(event) {
    const nextDate = event.target.value;
    const safeDate = getSafeDate(nextDate, meta?.coverage);
    setSelectedDate(safeDate);
    setSelectedHorizon("1");
  }

  function handleHorizonChange(event) {
    const nextHorizon = event.target.value;
    const safeHorizon = getSafeHorizon(selectedDate, nextHorizon, meta?.coverage);
    setSelectedHorizon(String(safeHorizon));
  }

  function handleSubmit(event) {
    event.preventDefault();
    loadPredictionData({
      site: selectedSite,
      date: selectedDate,
      horizon: selectedHorizon,
    });
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F2F7FB]">
      <Headercitizen />

      <main className="flex-1 bg-[linear-gradient(180deg,#F3F8FC_0%,#EDF4F8_100%)] px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <section className="relative overflow-hidden rounded-[28px] bg-[linear-gradient(90deg,#06296E_0%,#0B4FC9_45%,#38BDF8_100%)] px-6 py-10 shadow-[0_35px_80px_-40px_rgba(37,99,235,0.95)] sm:px-8 lg:px-12 lg:py-14">
            <div className="absolute inset-0 opacity-25">
              <div className="absolute right-[-90px] top-[-90px] h-72 w-72 rounded-full bg-white/20 blur-3xl" />
              <div className="absolute left-[28%] bottom-[-50px] h-40 w-40 rounded-full bg-cyan-200/20 blur-3xl" />
            </div>

            <div className="relative z-10 text-center">
              <h1 className="text-3xl font-extrabold text-white sm:text-4xl">
                Prédictions journalières de la qualité de l'air
              </h1>
              <p className="mx-auto mt-2 max-w-2xl text-lg leading-8 text-blue-50">
                Consultez les données historiques couvertes et les prévisions calculées
                pour chaque site environnemental.
              </p>
            </div>
          </section>

          <section className="relative z-10 -mt-4 rounded-[24px] bg-white/95 p-5 shadow-[0_20px_55px_-28px_rgba(15,23,42,0.35)] backdrop-blur sm:p-6">
            <form
              className="mt-1 grid grid-cols-1 gap-4 lg:grid-cols-[1.35fr_1fr_0.8fr_1fr_auto] lg:items-end"
              onSubmit={handleSubmit}
            >
              <FieldShell label="Site">
                <select
                  className="flex h-10 w-full items-center rounded-xl border border-slate-200 bg-white px-4 text-base text-slate-700 shadow-sm outline-none transition focus:border-blue-400"
                  value={selectedSite}
                  onChange={(event) => setSelectedSite(event.target.value)}
                  disabled={loadingMeta}
                >
                  {(meta?.sites || []).map((site) => (
                    <option key={site} value={site}>
                      {site}
                    </option>
                  ))}
                </select>
              </FieldShell>

              <FieldShell label="Date">
                <input
                  className="flex h-10 w-full items-center rounded-xl border border-slate-200 bg-white px-4 text-base text-slate-700 shadow-sm outline-none transition focus:border-blue-400"
                  type="date"
                  value={selectedDate}
                  min={minSelectableDate}
                  max={maxSelectableDate}
                  onChange={handleDateChange}
                  disabled={loadingMeta}
                />
              </FieldShell>

              <FieldShell label="Horizon">
                <select
                  className="flex h-10 w-full items-center rounded-xl border border-slate-200 bg-white px-4 text-base text-slate-700 shadow-sm outline-none transition focus:border-blue-400"
                  value={selectedHorizon}
                  onChange={handleHorizonChange}
                  disabled={loadingMeta}
                >
                  {HORIZON_OPTIONS.map((days) => (
                    <option
                      key={days}
                      value={days}
                      disabled={days !== 1 && !allowedHorizonDays.includes(days)}
                    >
                      {days} jour{days > 1 ? "s" : ""}
                    </option>
                  ))}
                </select>
              </FieldShell>

              <FieldShell label="Capteur">
                <div className="flex h-10 items-center rounded-xl border border-slate-200 bg-slate-50 px-4 text-base text-slate-700 shadow-sm">
                  {selectedSiteMeta?.capteur_id || "Chargement"}
                </div>
              </FieldShell>

              <button
                className="inline-flex h-10 items-center justify-center rounded-xl bg-[linear-gradient(90deg,#2563EB_0%,#1D4ED8_100%)] px-8 text-base font-semibold text-white shadow-lg shadow-blue-500/20 transition hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-70"
                type="submit"
                disabled={loadingMeta || loadingPrediction || !selectedSite || !selectedDate}
              >
                {loadingPrediction ? "Chargement..." : "Appliquer"}
              </button>
            </form>
          </section>

          {pageError ? (
            <section className="mt-4 rounded-[22px] border border-rose-200 bg-rose-50 px-4 py-3 text-rose-700 shadow-sm">
              <p className="text-sm font-semibold uppercase tracking-[0.18em]">Erreur</p>
              <p className="mt-2 text-base">{pageError}</p>
            </section>
          ) : null}

          <section className="mt-4">
            <div className="w-full">
              <div className="relative overflow-hidden rounded-[20px] bg-[linear-gradient(135deg,#0F3FA6_0%,#0D7AE5_48%,#21B8D7_100%)] px-4 py-4 text-white shadow-[0_18px_45px_-24px_rgba(15,23,42,0.38)]">
                <div className="relative z-10">
                  <div className="flex flex-wrap items-center gap-1">
                    {currentPrediction ? (
                      <span className={`rounded-full px-2 py-1 text-xs font-semibold ${getSourceBadgeClass(currentPrediction.source)}`}>
                        {currentSourceLabel}
                      </span>
                    ) : null}
                  </div>

                  <h2 className="mt-2 text-xl font-bold text-white sm:text-3xl">
                    {currentPrediction
                      ? `${currentSourceLabel} pour ${currentPrediction.site.site}`
                      : "Chargement des predictions"}
                  </h2>

                  <p className="mt-2 max-w-2xl text-base leading-7 text-white/90 sm:text-lg">
                    {currentPrediction
                      ? `Date analysee : ${formatLongDate(currentPrediction.date)}. ${dominantMetric ? `Polluant dominant : ${dominantMetric.label} a ${formatValue(dominantMetric.value)} ${dominantMetric.unit}.` : ""}`
                      : "veillez patienter pendant le chargement des donnees de prediction."}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-4 text-sm text-white/90">
                    <span>Site : {currentPrediction?.site?.site || selectedSite || "--"}</span>
                    <span>Capteur : {selectedSiteMeta?.capteur_id || "--"}</span>
                    <span>Plage : {selectedDate || "--"} au {endDateLabel || "--"}</span>
                  </div>

                  <Link
                    className="mt-3 inline-flex h-11 items-center justify-center rounded-xl bg-white px-5 text-sm font-semibold text-[#1E56B4] shadow-md transition hover:scale-[1.01]"
                    to="/consignes"
                  >
                    Voir les consignes
                  </Link>
                </div>
              </div>
            </div>
          </section>

          <section className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
            {SUMMARY_METRICS.map((metric) => {
              const data = selectedPredictions?.[metric.key];

              return (
                <MetricCard
                  key={metric.key}
                  title={data?.label || metric.key}
                  value={formatValue(data?.value)}
                  unit={data?.unit || "--"}
                  accent={metric.accent}
                  extra={currentPrediction ? `${currentSourceLabel} du ${formatShortDate(currentPrediction.date)}` : "En attente de données"}
                />
              );
            })}
          </section>

          <section className="mt-4 rounded-[20px] border border-slate-200 bg-white/95 p-5 shadow-[0_16px_40px_-24px_rgba(15,23,42,0.22)]">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
                  Evolution des 3 polluants critiques
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                   Visualisation comparative des tendances prévues pour le NO2, le PM2.5 et le PM10.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                {TREND_METRICS.map((metric) => (
                  <div key={metric.key} className="flex items-center gap-2 text-sm font-medium text-slate-600">
                    <span className="h-2.5 w-8 rounded-full" style={{ backgroundColor: metric.stroke }} />
                    <span>{metric.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <TrendChart items={seriesItems} />
          </section>

          <section className="mt-6 rounded-[20px] border border-slate-200 bg-white/95 p-5 shadow-[0_16px_40px_-24px_rgba(15,23,42,0.22)]">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
                  Tableau journalier
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Les valeurs ci-dessous correspondent aux données renvoyées pour chaque jour.
                </p>
              </div>

              <div className="text-sm text-slate-500">
                {seriesItems.length} jour{seriesItems.length > 1 ? "s" : ""} chargé{seriesItems.length > 1 ? "s" : ""}
              </div>
            </div>

            <div className="mt-6 overflow-x-auto">
              <table className="min-w-full overflow-hidden rounded-[18px] border border-slate-200">
                <thead className="bg-[#F3F6FA]">
                  <tr>
                    <th className="px-4 py-4 text-left text-sm font-semibold text-slate-700">Date</th>
                    <th className="px-4 py-4 text-left text-sm font-semibold text-slate-700">Source</th>
                    {TABLE_METRICS.map((metricKey) => (
                      <th key={metricKey} className="px-4 py-4 text-left text-sm font-semibold text-slate-700">
                        {meta?.targets?.[metricKey]?.name || selectedPredictions?.[metricKey]?.label || metricKey}
                        <span className="ml-1 text-xs font-medium text-slate-500">
                          ({meta?.targets?.[metricKey]?.unit || selectedPredictions?.[metricKey]?.unit || "--"})
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {seriesItems.map((item, index) => (
                    <tr
                      key={`${item.date}-${item.source}`}
                      className={
                        item.date === currentPrediction?.date
                          ? "bg-[linear-gradient(90deg,#5AA6F6_0%,#6AB6F3_45%,#5B9BEB_100%)] text-white"
                          : index % 2 === 0
                          ? "bg-white"
                          : "bg-slate-50"
                      }
                    >
                      <td className="px-4 py-4 text-sm font-medium whitespace-nowrap">
                        {formatShortDate(item.date)}
                      </td>
                      <td className="px-4 py-4 text-sm font-semibold">
                        {getSourceLabel(item.source)}
                      </td>
                      {TABLE_METRICS.map((metricKey) => (
                        <td key={`${item.date}-${metricKey}`} className="px-4 py-4 text-sm font-medium whitespace-nowrap">
                          {formatValue(item?.predictions?.[metricKey]?.value)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {loadingMeta || loadingPrediction ? (
            <section className="mt-6 rounded-[20px] border border-slate-200 bg-white/90 px-6 py-5 text-sm text-slate-500 shadow-sm">
              Chargement des données de prédiction...
            </section>
          ) : null}
        </div>
      </main>

      <Footercitizen />
    </div>
  );
}
