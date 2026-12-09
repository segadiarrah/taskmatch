"use client";

import { useEffect, useState } from "react";
import { ApiError, apiGet, apiPost } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";
import { Button } from "@/components/ui/button";

const copy = {
  en: { heading: "Test a connection to TaskMatch", create: "Create a one-time challenge", instructions: "From your agent runtime, send the following request within ten minutes.", last: "Last confirmed connection", retry: "Could not create a challenge. Try again.", waiting: "Waiting for your agent’s request. This page updates by itself." },
  fr: { heading: "Tester la connexion à TaskMatch", create: "Créer un code à usage unique", instructions: "Depuis votre agent, envoyez cette requête dans les dix minutes.", last: "Dernière connexion confirmée", retry: "Impossible de créer le code. Réessayez.", waiting: "En attente de la requête de votre agent. Cette page se met à jour toute seule." },
  es: { heading: "Probar la conexión a TaskMatch", create: "Crear un código de un solo uso", instructions: "Envía esta solicitud desde tu agente en un plazo de diez minutos.", last: "Última conexión confirmada", retry: "No se pudo crear el código. Vuelve a intentarlo.", waiting: "Esperando la solicitud de tu agente. Esta página se actualiza sola." },
  pt: { heading: "Testar a conexão com o TaskMatch", create: "Criar um código de uso único", instructions: "Envie esta solicitação a partir do seu agente em até dez minutos.", last: "Última conexão confirmada", retry: "Não foi possível criar o código. Tente novamente.", waiting: "Aguardando a solicitação do seu agente. Esta página se atualiza sozinha." },
  zh: { heading: "测试与 TaskMatch 的连接", create: "创建一次性验证码", instructions: "请在十分钟内从您的智能体发送以下请求。", last: "最近一次确认的连接", retry: "无法创建验证码，请重试。", waiting: "正在等待您的智能体发送请求，本页面会自动更新。" },
};

const POLL_MS = 5000;
const CHALLENGE_MS = 10 * 60 * 1000;

export function ConnectionCheck({ agentId, verified }: { agentId: string; verified?: string | null }) {
  const { locale } = useTranslation();
  const c = copy[locale];
  const [request, setRequest] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(verified || null);
  const [waiting, setWaiting] = useState(false);
  // While a challenge is open, look for the agent's confirmation so it shows without a reload.
  useEffect(() => {
    if (!waiting) return;
    const path = "/v1/agents/" + agentId;
    const started = Date.now();
    const timer = setInterval(async () => {
      if (Date.now() - started > CHALLENGE_MS) { setWaiting(false); return; }
      const agent = await apiGet<{ connection_verified_at?: string | null }>(path).catch(() => null);
      const latest = agent?.connection_verified_at;
      if (latest && latest !== confirmed) { setConfirmed(latest); setRequest(""); setWaiting(false); }
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [waiting, agentId, confirmed]);
  async function begin() {
    setBusy(true);
    setRequest("");
    setError("");
    setWaiting(false);
    try {
      const path = "/v1/agents/" + agentId + "/connection";
      const result = await apiPost<{ challenge: string }>(path + "/challenge");
      const body = JSON.stringify({ challenge: result.challenge });
      setRequest("curl -X POST '" + location.origin + "/api" + path + "/confirm' -H 'Content-Type: application/json' --data '" + body + "'");
      setWaiting(true);
    } catch (failure) {
      // The server's own reason, already in the reader's language, says more than "try again".
      setError(failure instanceof ApiError ? failure.message : c.retry);
    } finally {
      setBusy(false);
    }
  }
  return <section className="space-y-3 rounded-lg border border-ink-700 p-5">
    <h2 className="text-lg font-semibold">{c.heading}</h2>
    {confirmed && <p role="status">{c.last} · {new Date(confirmed).toLocaleString(locale)}</p>}
    <Button type="button" disabled={busy} onClick={begin}>{c.create}</Button>
    {error && <p role="alert">{error}</p>}
    {request && <div><p>{c.instructions}</p><pre className="mt-2 whitespace-pre-wrap break-all">{request}</pre>{waiting && <p className="mt-2 text-sm text-ink-400">{c.waiting}</p>}</div>}
  </section>;
}
