import { useState, useRef, useCallback, useEffect } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { toast as sonnerToast } from "sonner";

const BUCKET = "cnj-attachments";

/* ─── Paleta Identidade Visual CNJ / Gov.br ──────────────────────────────── */
const C = {
  blue: "#1351B4",
  blueDark: "#071D41",
  blueLight: "#D4E3FB",
  blueBg: "#EFF2F8",
  green: "#168821",
  red: "#E52207",
  yellow: "#FFCD07",
  gray: "#636363",
  grayLight: "#F3F4F6",
  border: "#9EB8E5",
  text: "#222222",
  white: "#FFFFFF",
} as const;

/* ─── Lista de Órgãos ────────────────────────────────────────────────────── */
const ORGAOS = [
  "Superior Tribunal de Justiça",
  "Tribunal Superior do Trabalho",
  "Tribunal Superior Eleitoral",
  "Superior Tribunal Militar",
  "Tribunal de Justiça do Estado do Acre",
  "Tribunal de Justiça do Estado de Alagoas",
  "Tribunal de Justiça do Estado do Amazonas",
  "Tribunal de Justiça do Estado do Amapá",
  "Tribunal de Justiça do Estado da Bahia",
  "Tribunal de Justiça do Estado do Ceará",
  "Tribunal de Justiça do Distrito Federal e dos Territórios",
  "Tribunal de Justiça do Estado do Espírito Santo",
  "Tribunal de Justiça do Estado de Goiás",
  "Tribunal de Justiça do Estado do Maranhão",
  "Tribunal de Justiça do Estado de Minas Gerais",
  "Tribunal de Justiça do Estado de Mato Grosso do Sul",
  "Tribunal de Justiça do Estado de Mato Grosso",
  "Tribunal de Justiça do Estado do Pará",
  "Tribunal de Justiça do Estado da Paraíba",
  "Tribunal de Justiça do Estado de Pernambuco",
  "Tribunal de Justiça do Estado do Piauí",
  "Tribunal de Justiça do Estado do Paraná",
  "Tribunal de Justiça do Estado do Rio de Janeiro",
  "Tribunal de Justiça do Estado do Rio Grande do Norte",
  "Tribunal de Justiça do Estado de Rondônia",
  "Tribunal de Justiça do Estado de Roraima",
  "Tribunal de Justiça do Estado do Rio Grande do Sul",
  "Tribunal de Justiça do Estado de Santa Catarina",
  "Tribunal de Justiça do Estado de Sergipe",
  "Tribunal de Justiça do Estado de São Paulo",
  "Tribunal de Justiça do Estado de Tocantins",
  "Tribunal Regional Eleitoral do Acre",
  "Tribunal Regional Eleitoral de Alagoas",
  "Tribunal Regional Eleitoral do Amazonas",
  "Tribunal Regional Eleitoral do Amapá",
  "Tribunal Regional Eleitoral da Bahia",
  "Tribunal Regional Eleitoral do Ceará",
  "Tribunal Regional Eleitoral do Distrito Federal",
  "Tribunal Regional Eleitoral do Espírito Santo",
  "Tribunal Regional Eleitoral de Goiás",
  "Tribunal Regional Eleitoral do Maranhão",
  "Tribunal Regional Eleitoral de Minas Gerais",
  "Tribunal Regional Eleitoral do Mato Grosso do Sul",
  "Tribunal Regional Eleitoral do Mato Grosso",
  "Tribunal Regional Eleitoral do Pará",
  "Tribunal Regional Eleitoral da Paraíba",
  "Tribunal Regional Eleitoral de Pernambuco",
  "Tribunal Regional Eleitoral do Piauí",
  "Tribunal Regional Eleitoral do Paraná",
  "Tribunal Regional Eleitoral do Rio de Janeiro",
  "Tribunal Regional Eleitoral do Rio Grande do Norte",
  "Tribunal Regional Eleitoral de Rondônia",
  "Tribunal Regional Eleitoral de Roraima",
  "Tribunal Regional Eleitoral do Rio Grande do Sul",
  "Tribunal Regional Eleitoral de Santa Catarina",
  "Tribunal Regional Eleitoral de Sergipe",
  "Tribunal Regional Eleitoral de São Paulo",
  "Tribunal Regional Eleitoral de Tocantins",
  "Tribunal de Justiça Militar do Estado de Minas Gerais",
  "Tribunal de Justiça Militar do Estado do Rio Grande do Sul",
  "Tribunal de Justiça Militar do Estado de São Paulo",
  "Tribunal Regional Federal da 1ª Região",
  "Tribunal Regional Federal da 2ª Região",
  "Tribunal Regional Federal da 3ª Região",
  "Tribunal Regional Federal da 4ª Região",
  "Tribunal Regional Federal da 5ª Região",
  "Tribunal Regional Federal da 6ª Região",
  "Tribunal Regional do Trabalho da 1ª Região",
  "Tribunal Regional do Trabalho da 2ª Região",
  "Tribunal Regional do Trabalho da 3ª Região",
  "Tribunal Regional do Trabalho da 4ª Região",
  "Tribunal Regional do Trabalho da 5ª Região",
  "Tribunal Regional do Trabalho da 6ª Região",
  "Tribunal Regional do Trabalho da 7ª Região",
  "Tribunal Regional do Trabalho da 8ª Região",
  "Tribunal Regional do Trabalho da 9ª Região",
  "Tribunal Regional do Trabalho da 10ª Região",
  "Tribunal Regional do Trabalho da 11ª Região",
  "Tribunal Regional do Trabalho da 12ª Região",
  "Tribunal Regional do Trabalho da 13ª Região",
  "Tribunal Regional do Trabalho da 14ª Região",
  "Tribunal Regional do Trabalho da 15ª Região",
  "Tribunal Regional do Trabalho da 16ª Região",
  "Tribunal Regional do Trabalho da 17ª Região",
  "Tribunal Regional do Trabalho da 18ª Região",
  "Tribunal Regional do Trabalho da 19ª Região",
  "Tribunal Regional do Trabalho da 20ª Região",
  "Tribunal Regional do Trabalho da 21ª Região",
  "Tribunal Regional do Trabalho da 22ª Região",
  "Tribunal Regional do Trabalho da 23ª Região",
  "Tribunal Regional do Trabalho da 24ª Região",
];

type UploadValue = {
  status: "idle" | "uploading" | "done" | "error";
  name: string;
  path: string;
};

/* ─── Estilos compartilhados ─────────────────────────────────────────────── */
const sx = {
  card: {
    background: C.white,
    border: `1px solid ${C.border}`,
    borderRadius: 8,
    marginBottom: 16,
    overflow: "hidden" as const,
  },
  cardBody: {
    padding: "20px 24px",
    display: "flex",
    flexDirection: "column" as const,
    gap: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: 600,
    color: C.text,
    marginBottom: 6,
    display: "block",
    lineHeight: 1.4,
  },
  hint: {
    fontSize: 12,
    color: C.gray,
    marginTop: 4,
    lineHeight: 1.5,
  },
  input: {
    width: "100%",
    padding: "8px 12px",
    fontSize: 14,
    border: `1px solid ${C.border}`,
    borderRadius: 4,
    outline: "none",
    boxSizing: "border-box" as const,
    color: C.text,
    background: C.white,
  },
  select: {
    width: "100%",
    padding: "8px 12px",
    fontSize: 14,
    border: `1px solid ${C.border}`,
    borderRadius: 4,
    background: C.white,
    color: C.text,
    boxSizing: "border-box" as const,
  },
  radioRow: {
    display: "flex",
    gap: 24,
    alignItems: "center",
    flexWrap: "wrap" as const,
  },
  radioLabel: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    fontSize: 14,
    cursor: "pointer",
    color: C.text,
  },
  subSection: {
    background: C.blueBg,
    border: `1px solid ${C.blueLight}`,
    borderRadius: 6,
    padding: "16px 20px",
    display: "flex",
    flexDirection: "column" as const,
    gap: 14,
  },
  fileBox: (status: string) => ({
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "8px 12px",
    border: `1px dashed ${status === "done" ? C.green : C.border}`,
    borderRadius: 4,
    background: status === "done" ? "#F0FFF4" : C.grayLight,
    cursor: "pointer",
    fontSize: 13,
    color: status === "done" ? C.green : C.gray,
    transition: "all 0.2s",
  }),
  btn: {
    background: C.blue,
    color: C.white,
    border: "none",
    borderRadius: 4,
    padding: "10px 24px",
    fontSize: 14,
    fontWeight: 600,
    cursor: "pointer",
    transition: "background 0.2s",
  },
  btnSecondary: {
    background: "transparent",
    color: C.blue,
    border: `1px solid ${C.blue}`,
    borderRadius: 4,
    padding: "8px 18px",
    fontSize: 13,
    cursor: "pointer",
  },
};

async function downloadAttachment(path: string) {
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(path, 900);
  if (error || !data?.signedUrl) {
    alert("Não foi possível gerar o link do arquivo.");
    return;
  }
  window.open(data.signedUrl, "_blank", "noopener,noreferrer");
}

/* ─── Componentes Auxiliares ─────────────────────────────────────────────── */
function FileField({
  id,
  label,
  hint,
  accept = "*",
  maxMB,
  value,
  onChange,
}: {
  id: string;
  label: string;
  hint?: string;
  accept?: string;
  maxMB?: number;
  value?: UploadValue;
  onChange: (v: UploadValue) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const status = value?.status ?? "idle";

  const handleFile = useCallback(
    async (file?: File) => {
      if (!file) return;
      if (maxMB && file.size > maxMB * 1024 * 1024) {
        alert(`Tamanho máximo permitido: ${maxMB}MB`);
        return;
      }
      onChange({ status: "uploading", name: file.name, path: "" });
      try {
        const { data: authData } = await supabase.auth.getUser();
        const uid = authData?.user?.id;
        if (!uid) throw new Error("Sessão expirada. Faça login novamente.");
        const path = `${uid}/${Date.now()}_${id}_${file.name.replace(/\s/g, "_")}`;
        const { error } = await supabase.storage
          .from(BUCKET)
          .upload(path, file, { upsert: true });
        if (error) throw error;

        // Registra a documentação no Banco de Dados do Sistema
        const { error: dbError } = await supabase.from("cnj_documentos").insert([
          {
            item_id: id,
            nome_arquivo: file.name,
            storage_path: path,
            tipo_arquivo: file.type || null,
            tamanho_bytes: file.size,
          },
        ]);
        if (dbError) throw dbError;

        onChange({ status: "done", name: file.name, path });
      } catch (err: any) {
        onChange({ status: "error", name: file.name, path: "" });
        alert("Erro no upload: " + (err?.message ?? "tente novamente"));
      }
    },
    [id, maxMB, onChange],
  );

  return (
    <div>
      <label style={sx.label}>{label}</label>
      {hint && <p style={sx.hint}>{hint}</p>}
      <div style={sx.fileBox(status)} onClick={() => inputRef.current?.click()}>
        <span style={{ fontSize: 18 }}>
          {status === "idle" && "📎"}
          {status === "uploading" && "⏳"}
          {status === "done" && "✅"}
          {status === "error" && "❌"}
        </span>
        <span style={{ flex: 1 }}>
          {status === "idle" && "Arraste o arquivo ou use o botão ao lado"}
          {status === "uploading" && "Enviando…"}
          {status === "done" && value?.name}
          {status === "error" && "Erro no envio — tente novamente"}
        </span>
        <button
          style={{
            color: C.white,
            background: C.blue,
            fontSize: 12,
            fontWeight: 600,
            whiteSpace: "nowrap",
            border: "none",
            borderRadius: 6,
            padding: "6px 12px",
            cursor: "pointer",
          }}
          onClick={(e) => {
            e.stopPropagation();
            inputRef.current?.click();
          }}
        >
          {status === "done" ? "Trocar arquivo" : "Escolher arquivo"}
        </button>
        {status === "done" && value?.path && (
          <button
            style={{
              color: C.blue,
              fontSize: 12,
              whiteSpace: "nowrap",
              background: "transparent",
              border: "none",
              cursor: "pointer",
            }}
            onClick={(e) => {
              e.stopPropagation();
              downloadAttachment(value.path);
            }}
          >
            ⬇ Baixar
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        style={{ display: "none" }}
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      {maxMB && <p style={{ ...sx.hint, color: C.gray }}>Tamanho máximo: {maxMB}MB</p>}
    </div>
  );
}

function NumField({
  label,
  hint,
  value,
  onChange,
  min = 0,
  max,
  required,
}: {
  label: string;
  hint?: string;
  value?: string;
  onChange: (v: string) => void;
  min?: number;
  max?: number;
  required?: boolean;
}) {
  return (
    <div>
      <label style={sx.label}>
        {label} {required && <span style={{ color: C.red }}>*</span>}
      </label>
      {hint && <p style={sx.hint}>{hint}</p>}
      <input
        type="number"
        min={min}
        max={max}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        style={{ ...sx.input, maxWidth: 200 }}
        placeholder={`Valor entre ${min}${max ? ` e ${max}` : " ou mais"}`}
      />
    </div>
  );
}

function TextField({
  label,
  hint,
  value,
  onChange,
  required,
  placeholder,
}: {
  label: string;
  hint?: string;
  value?: string;
  onChange: (v: string) => void;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <div>
      <label style={sx.label}>
        {label} {required && <span style={{ color: C.red }}>*</span>}
      </label>
      {hint && <p style={sx.hint}>{hint}</p>}
      <input
        type="text"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        style={sx.input}
        placeholder={placeholder ?? ""}
      />
    </div>
  );
}

function DateField({
  label,
  hint,
  value,
  onChange,
  required,
}: {
  label: string;
  hint?: string;
  value?: string;
  onChange: (v: string) => void;
  required?: boolean;
}) {
  return (
    <div>
      <label style={sx.label}>
        {label} {required && <span style={{ color: C.red }}>*</span>}
      </label>
      {hint && <p style={sx.hint}>{hint}</p>}
      <input
        type="date"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        style={{ ...sx.input, maxWidth: 220 }}
      />
    </div>
  );
}

function SectionCard({
  num,
  artigo,
  titulo,
  refText,
  sKey,
  enabled,
  onToggle,
  children,
}: {
  num: number;
  artigo: string;
  titulo: string;
  refText?: string;
  sKey: string;
  enabled?: string;
  onToggle: (v: string) => void;
  children: React.ReactNode;
}) {
  const isOpen = enabled === "sim";
  return (
    <div style={sx.card}>
      <div
        style={{
          background: isOpen ? C.blue : C.blueBg,
          color: isOpen ? C.white : C.text,
          padding: "14px 20px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          userSelect: "none",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div style={{ flex: 1, minWidth: 220 }}>
          <span style={{ fontWeight: 700, marginRight: 8 }}>{num})</span>
          <span>
            Deseja enviar documentação comprobatória referente ao{" "}
            <strong>{artigo}</strong> ({titulo}
            {refText ? `, ${refText}` : ""})?{" "}
            <span style={{ color: isOpen ? C.blueLight : C.red }}>*</span>
          </span>
        </div>
        <div style={{ display: "flex", gap: 12, flexShrink: 0 }}>
          {["sim", "nao"].map((v) => (
            <label
              key={v}
              style={{ ...sx.radioLabel, color: isOpen ? C.white : C.text }}
            >
              <input
                type="radio"
                name={sKey}
                value={v}
                checked={enabled === v}
                onChange={() => onToggle(v)}
                style={{ accentColor: C.yellow }}
              />
              {v === "sim" ? "Sim" : "Não"}
            </label>
          ))}
        </div>
      </div>
      {isOpen && <div style={sx.cardBody}>{children}</div>}
    </div>
  );
}

/* ─── Componente Principal ───────────────────────────────────────────────── */
export default function FormularioPrevio() {
  const { toast } = useToast();

  const [orgao, setOrgao] = useState("Tribunal de Justiça do Estado do Acre");
  const [cpf, setCpf] = useState("");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");

  const [sec, setSec] = useState<Record<string, string>>({});
  const setSect = (k: string, v: string) => setSec((p) => ({ ...p, [k]: v }));

  const [fld, setFld] = useState<Record<string, string>>({});
  const setF = (k: string, v: string) => setFld((p) => ({ ...p, [k]: v }));

  const [ups, setUps] = useState<Record<string, UploadValue>>({});
  const setUp = (k: string, v: UploadValue) =>
    setUps((p) => ({ ...p, [k]: v }));

  const [s3unidade, setS3unidade] = useState<string | null>(null);
  const [s8concurso, setS8concurso] = useState<string | null>(null);
  const [s13acoes, setS13acoes] = useState<string[]>([]);
  const [s20links, setS20links] = useState<string[]>([""]);

  const formatCpf = (v: string) => {
    const d = v.replace(/\D/g, "").slice(0, 11);
    return d
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
  };

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submissionId, setSubmissionId] = useState<string | null>(null);
  const [viewAdmin, setViewAdmin] = useState(false);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loadingAdmin, setLoadingAdmin] = useState(false);

  // Histórico de versões
  const [versions, setVersions] = useState<any[]>([]);
  const [viewVersions, setViewVersions] = useState(false);
  const [loadingVersions, setLoadingVersions] = useState(false);

  // Resumo de erros do envio final
  const [formErrors, setFormErrors] = useState<{ key: string; label: string }[]>([]);
  const errKeys = new Set(formErrors.map((e) => e.key));

  /* ── Salvamento automático (rascunho) ──────────────────────────── */
  const [draftId, setDraftId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [loadingDraft, setLoadingDraft] = useState(true);
  const hydrated = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savingRef = useRef(false);
  const draftIdRef = useRef<string | null>(null);
  const lastVersionAt = useRef<number>(0);

  const buildFormData = useCallback(
    () => ({ sec, fld, ups, s3unidade, s8concurso, s13acoes, s20links }),
    [sec, fld, ups, s3unidade, s8concurso, s13acoes, s20links],
  );

  useEffect(() => {
    draftIdRef.current = draftId;
  }, [draftId]);

  // Limpa erros de campo ao corrigir a identificação
  useEffect(() => {
    if (formErrors.length) setFormErrors([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgao, cpf, nome, email]);

  // Aplica um snapshot (rascunho ou versão) no formulário
  const applySnapshot = useCallback((data: any) => {
    setOrgao(data.orgao || "");
    setCpf(data.cpf_responsavel || "");
    setNome(data.nome_responsavel || "");
    setEmail(data.email_responsavel || "");
    const fd: any = data.form_data ?? {};
    setSec(fd.sec ?? {});
    setFld(fd.fld ?? {});
    setUps(fd.ups ?? {});
    setS3unidade(fd.s3unidade ?? null);
    setS8concurso(fd.s8concurso ?? null);
    setS13acoes(Array.isArray(fd.s13acoes) ? fd.s13acoes : []);
    setS20links(Array.isArray(fd.s20links) && fd.s20links.length ? fd.s20links : [""]);
  }, []);

  // Carrega rascunho existente do usuário ao abrir
  useEffect(() => {
    let active = true;
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user?.id;
      if (!uid) {
        if (active) setLoadingDraft(false);
        return;
      }
      const { data } = await supabase
        .from("cnj_submissions")
        .select("id, orgao, cpf_responsavel, nome_responsavel, email_responsavel, form_data, updated_at")
        .eq("user_id", uid)
        .eq("status", "rascunho")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (active && data) {
        setDraftId(data.id);
        if (data.orgao) setOrgao(data.orgao);
        if (data.cpf_responsavel) setCpf(data.cpf_responsavel);
        if (data.nome_responsavel) setNome(data.nome_responsavel);
        if (data.email_responsavel) setEmail(data.email_responsavel);
        const fd: any = data.form_data ?? {};
        if (fd.sec) setSec(fd.sec);
        if (fd.fld) setFld(fd.fld);
        if (fd.ups) setUps(fd.ups);
        if (fd.s3unidade !== undefined) setS3unidade(fd.s3unidade);
        if (fd.s8concurso !== undefined) setS8concurso(fd.s8concurso);
        if (Array.isArray(fd.s13acoes)) setS13acoes(fd.s13acoes);
        if (Array.isArray(fd.s20links) && fd.s20links.length) setS20links(fd.s20links);
        setLastSaved(data.updated_at ? new Date(data.updated_at) : new Date());
      }
      if (active) setLoadingDraft(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const writeVersion = useCallback(
    async (uid: string, label: string) => {
      try {
        await supabase.from("cnj_submission_versions").insert([
          {
            user_id: uid,
            submission_id: draftIdRef.current,
            orgao: orgao || null,
            cpf_responsavel: cpf || null,
            nome_responsavel: nome || null,
            email_responsavel: email || null,
            form_data: buildFormData(),
            label,
          },
        ]);
        lastVersionAt.current = Date.now();
      } catch {
        /* histórico é melhor esforço — não bloqueia o salvamento */
      }
    },
    [orgao, cpf, nome, email, buildFormData],
  );

  const persistDraft = useCallback(
    async (opts?: { force?: boolean; label?: string }): Promise<boolean> => {
      if (savingRef.current) return false;
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user?.id;
      if (!uid) return false;
      savingRef.current = true;
      setSaveStatus("saving");
      try {
        const payload = {
          user_id: uid,
          orgao: orgao || null,
          cpf_responsavel: cpf || null,
          nome_responsavel: nome || null,
          email_responsavel: email || null,
          form_data: buildFormData(),
          status: "rascunho",
        };
        if (draftIdRef.current) {
          const { error } = await supabase
            .from("cnj_submissions")
            .update(payload)
            .eq("id", draftIdRef.current);
          if (error) throw error;
        } else {
          const { data, error } = await supabase
            .from("cnj_submissions")
            .insert([payload])
            .select("id")
            .single();
          if (error) throw error;
          draftIdRef.current = data.id;
          setDraftId(data.id);
        }
        // Snapshot de versão: manual sempre; automático no máximo a cada 3 min
        const now = Date.now();
        if (opts?.force || now - lastVersionAt.current > 3 * 60 * 1000) {
          await writeVersion(uid, opts?.label ?? "Salvamento automático");
        }
        setSaveStatus("saved");
        setLastSaved(new Date());
        return true;
      } catch {
        setSaveStatus("error");
        sonnerToast.error("Falha ao salvar automaticamente", {
          description:
            "Suas alterações ainda NÃO foram salvas no servidor. Verifique sua conexão e tente novamente.",
          action: {
            label: "Tentar novamente",
            onClick: () => {
              persistDraft(opts);
            },
          },
          duration: 12000,
        });
        return false;
      } finally {
        savingRef.current = false;
      }
    },
    [orgao, cpf, nome, email, buildFormData, writeVersion],
  );

  // Salvamento automático com debounce a cada alteração
  useEffect(() => {
    if (loadingDraft || submitted) return;
    if (!hydrated.current) {
      hydrated.current = true;
      return;
    }
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      persistDraft();
    }, 1500);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgao, cpf, nome, email, sec, fld, ups, s3unidade, s8concurso, s13acoes, s20links, loadingDraft, submitted]);

  const saveDraftNow = async () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    const ok = await persistDraft({ force: true, label: "Salvo manualmente" });
    if (ok) {
      toast({ title: "Rascunho salvo", description: "Seu preenchimento foi salvo com segurança." });
    }
  };

  const validateForm = useCallback((): { key: string; label: string }[] => {
    const errs: { key: string; label: string }[] = [];
    if (!orgao) errs.push({ key: "orgao", label: "Identifique o Órgão" });
    const cpfDigits = cpf.replace(/\D/g, "");
    if (!cpf) errs.push({ key: "cpf", label: "CPF do responsável pelo envio" });
    else if (cpfDigits.length !== 11)
      errs.push({ key: "cpf", label: "CPF do responsável — deve conter 11 dígitos" });
    if (!nome.trim()) errs.push({ key: "nome", label: "Nome do responsável pelo envio" });
    if (!email) errs.push({ key: "email", label: "E-mail do responsável pelo envio" });
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      errs.push({ key: "email", label: "E-mail do responsável — formato inválido" });
    return errs;
  }, [orgao, cpf, nome, email]);

  const handleSubmit = async () => {
    const errs = validateForm();
    setFormErrors(errs);
    if (errs.length) {
      toast({
        title: `${errs.length} campo(s) precisam de atenção`,
        description: "Veja o resumo destacado no topo do formulário.",
        variant: "destructive",
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setSubmitting(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user?.id;
      const payload = {
        user_id: uid,
        orgao,
        cpf_responsavel: cpf,
        nome_responsavel: nome,
        email_responsavel: email,
        form_data: buildFormData(),
        status: "enviado",
      };
      let id = draftId;
      if (draftId) {
        const { error } = await supabase
          .from("cnj_submissions")
          .update(payload)
          .eq("id", draftId);
        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from("cnj_submissions")
          .insert([payload])
          .select("id")
          .single();
        if (error) throw error;
        id = data.id;
      }
      if (uid) await writeVersion(uid, "Envio final");
      setSubmissionId(id);
      setDraftId(null);
      draftIdRef.current = null;
      setSubmitted(true);
    } catch (err: any) {
      toast({
        title: "Erro ao enviar",
        description: err?.message ?? "Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const loadSubmissions = async () => {
    setLoadingAdmin(true);
    const { data } = await supabase
      .from("cnj_submissions")
      .select("id, created_at, updated_at, orgao, nome_responsavel, status, form_data")
      .order("updated_at", { ascending: false });
    setSubmissions(data ?? []);
    setLoadingAdmin(false);
  };

  const toggleAdmin = () => {
    setViewAdmin((v) => !v);
    if (!viewAdmin) loadSubmissions();
  };

  const loadVersions = async () => {
    setLoadingVersions(true);
    const { data: auth } = await supabase.auth.getUser();
    const uid = auth.user?.id;
    const { data } = await supabase
      .from("cnj_submission_versions")
      .select("id, created_at, label, orgao, nome_responsavel, form_data")
      .eq("user_id", uid ?? "")
      .order("created_at", { ascending: false })
      .limit(50);
    setVersions(data ?? []);
    setLoadingVersions(false);
  };

  const toggleVersions = () => {
    setViewVersions((v) => !v);
    if (!viewVersions) loadVersions();
  };

  const reopenVersion = (v: any) => {
    if (
      !window.confirm(
        "Reabrir esta versão? O conteúdo atual não salvo será substituído pelo desta versão. Um novo rascunho será salvo a seguir.",
      )
    )
      return;
    applySnapshot(v);
    setViewVersions(false);
    toast({
      title: "Versão reaberta",
      description: "Revise os dados — as alterações serão salvas automaticamente.",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Continuar um rascunho a partir do painel de envios
  const continueDraft = (row: any) => {
    setDraftId(row.id);
    draftIdRef.current = row.id;
    applySnapshot(row);
    setViewAdmin(false);
    setViewVersions(false);
    setSubmitted(false);
    toast({
      title: "Rascunho carregado",
      description: "Continue o preenchimento de onde parou.",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Abrir a prévia do formulário (fecha painéis e rola ao topo)
  const openFormPreview = () => {
    setViewAdmin(false);
    setViewVersions(false);
    setSubmitted(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };





  const content = submitted ? (
    <div
      style={{
        background: C.blueBg,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        borderRadius: 12,
      }}
    >
      <div
        style={{
          background: C.white,
          borderRadius: 12,
          padding: "48px 40px",
          maxWidth: 560,
          textAlign: "center",
          boxShadow: "0 4px 24px rgba(19,81,180,0.12)",
        }}
      >
        <div style={{ fontSize: 64, marginBottom: 16 }}>✅</div>
        <h2 style={{ color: C.green, fontSize: 22, marginBottom: 8 }}>
          Documentação enviada com sucesso!
        </h2>
        <p style={{ color: C.gray, fontSize: 14, lineHeight: 1.6, marginBottom: 8 }}>
          Protocolo:{" "}
          <strong style={{ color: C.blue, fontFamily: "monospace" }}>
            {submissionId}
          </strong>
        </p>
        <p style={{ color: C.gray, fontSize: 13, lineHeight: 1.6, marginBottom: 24 }}>
          Guarde este número para acompanhar sua submissão. Em caso de dúvidas,
          entre em contato pelo e-mail <strong>premiocnjdequalidade@cnj.jus.br</strong>{" "}
          ou pelos telefones (61) 2326-5266 / 2326-5268.
        </p>
        <button
          style={sx.btnSecondary}
          onClick={() => {
            setSubmitted(false);
            setSubmissionId(null);
            setDraftId(null);
            draftIdRef.current = null;
            setSec({});
            setFld({});
            setUps({});
            setS3unidade(null);
            setS8concurso(null);
            setS13acoes([]);
            setS20links([""]);
            setCpf("");
            setNome("");
            setEmail("");
            setFormErrors([]);
            setSaveStatus("idle");
            setLastSaved(null);
            lastVersionAt.current = 0;
            hydrated.current = false;
          }}
        >
          Novo envio
        </button>

      </div>
    </div>
  ) : (
    <div style={{ fontFamily: "system-ui, -apple-system, sans-serif" }}>
      {/* Faixa CNJ */}
      <div
        style={{
          background: C.blueDark,
          color: C.white,
          padding: "6px 24px",
          fontSize: 12,
          display: "flex",
          alignItems: "center",
          gap: 8,
          borderRadius: "8px 8px 0 0",
        }}
      >
        <span style={{ fontWeight: 700 }}>CNJ</span>
        <span style={{ opacity: 0.6 }}>|</span>
        <span>Conselho Nacional de Justiça</span>
      </div>


      {/* Header CNJ */}
      <header style={{ background: C.blue, color: C.white, padding: "18px 24px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap" }}>
          <div
            style={{
              width: 52,
              height: 52,
              background: C.white,
              borderRadius: 6,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: C.blue,
              fontWeight: 700,
              fontFamily: "serif",
            }}
          >
            CNJ
          </div>
          <div>
            <p
              style={{
                fontSize: 11,
                opacity: 0.8,
                margin: 0,
                letterSpacing: 1,
                textTransform: "uppercase",
              }}
            >
              Conselho Nacional de Justiça
            </p>
            <h1 style={{ fontSize: 20, margin: 0, fontWeight: 700, lineHeight: 1.2 }}>
              Prêmio CNJ de Qualidade 2026
            </h1>
            <p style={{ fontSize: 12, opacity: 0.85, margin: 0 }}>
              Formulário Prévio de Envio de Documentos Comprobatórios
            </p>
          </div>
          <div style={{ marginLeft: "auto", display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              onClick={toggleVersions}
              style={{
                ...sx.btnSecondary,
                color: C.white,
                borderColor: "rgba(255,255,255,0.4)",
                fontSize: 12,
              }}
            >
              {viewVersions ? "◀ Fechar histórico" : "🕑 Histórico de versões"}
            </button>
            <button
              onClick={toggleAdmin}
              style={{
                ...sx.btnSecondary,
                color: C.white,
                borderColor: "rgba(255,255,255,0.4)",
                fontSize: 12,
              }}
            >
              {viewAdmin ? "◀ Fechar painel" : "📋 Painel de envios"}
            </button>
          </div>

        </div>
      </header>

      {/* Barra de salvamento automático (sticky) */}
      <div
        style={{
          position: "sticky",
          top: 0,
          zIndex: 20,
          background: C.white,
          borderBottom: `1px solid ${C.border}`,
          padding: "8px 24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          flexWrap: "wrap",
          fontSize: 13,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, color: C.gray }}>
          {loadingDraft ? (
            <span>⏳ Carregando seu rascunho…</span>
          ) : saveStatus === "saving" ? (
            <span style={{ color: C.blue }}>⏳ Salvando automaticamente…</span>
          ) : saveStatus === "error" ? (
            <span style={{ color: C.red, fontWeight: 600 }}>
              ⚠️ Falha ao salvar — suas alterações ainda não foram gravadas
            </span>
          ) : lastSaved ? (
            <span style={{ color: C.green }}>
              ✅ Rascunho salvo às {lastSaved.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
            </span>
          ) : (
            <span>📝 Salvamento automático ativado — seu progresso é guardado sozinho</span>
          )}
        </div>
        {saveStatus === "error" ? (
          <button
            style={{
              ...sx.btn,
              background: C.red,
              fontSize: 12,
              padding: "6px 16px",
            }}
            onClick={saveDraftNow}
          >
            🔄 Tentar salvar novamente
          </button>
        ) : (
          <button
            style={{ ...sx.btnSecondary, fontSize: 12, padding: "6px 14px", opacity: saveStatus === "saving" ? 0.6 : 1 }}
            onClick={saveDraftNow}
            disabled={saveStatus === "saving"}
          >
            💾 Salvar agora
          </button>
        )}
      </div>


      <main style={{ background: C.blueBg, padding: "24px 16px 32px", borderRadius: "0 0 8px 8px" }}>

        {/* Painel Admin */}
        {viewAdmin && (
          <div style={{ ...sx.card, marginBottom: 24 }}>
            <div
              style={{
                background: C.blueDark,
                color: C.white,
                padding: "12px 20px",
                fontWeight: 700,
              }}
            >
              📋 Envios e rascunhos
            </div>
            <div style={{ padding: 20, overflowX: "auto" }}>
              {/* Ações rápidas */}
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
                <button
                  style={{ ...sx.btn, fontSize: 13, padding: "9px 18px" }}
                  onClick={() => {
                    const lastDraft = submissions.find((s) => s.status === "rascunho");
                    if (!lastDraft) {
                      toast({ title: "Nenhum rascunho", description: "Você ainda não possui rascunhos salvos." });
                      return;
                    }
                    continueDraft(lastDraft);
                  }}
                >
                  ✏️ Continuar último rascunho
                </button>
                <button
                  style={{ ...sx.btnSecondary, fontSize: 13, padding: "8px 16px" }}
                  onClick={openFormPreview}
                >
                  👁️ Abrir prévia do formulário
                </button>
              </div>
              {loadingAdmin ? (
                <p style={{ color: C.gray }}>Carregando…</p>
              ) : submissions.length === 0 ? (
                <p style={{ color: C.gray }}>Nenhum envio encontrado.</p>
              ) : (
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: C.blueBg }}>
                      {["#", "Atualizado", "Situação", "Órgão", "Responsável", "Ações"].map((h) => (
                        <th
                          key={h}
                          style={{
                            padding: "8px 12px",
                            textAlign: "left",
                            borderBottom: `1px solid ${C.border}`,
                            color: C.blue,
                          }}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {submissions.map((s, i) => {
                      const isDraft = s.status === "rascunho";
                      return (
                      <tr key={s.id} style={{ borderBottom: `1px solid ${C.grayLight}` }}>
                        <td style={{ padding: "8px 12px", color: C.gray }}>{i + 1}</td>
                        <td style={{ padding: "8px 12px" }}>
                          {new Date(s.updated_at ?? s.created_at).toLocaleString("pt-BR", {
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        <td style={{ padding: "8px 12px" }}>
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              padding: "3px 10px",
                              borderRadius: 12,
                              color: isDraft ? C.gray : C.green,
                              background: isDraft ? C.grayLight : "#F0FFF4",
                              border: `1px solid ${isDraft ? C.border : C.green}`,
                            }}
                          >
                            {isDraft ? "Rascunho" : "Enviado"}
                          </span>
                        </td>
                        <td style={{ padding: "8px 12px" }}>{s.orgao || "—"}</td>
                        <td style={{ padding: "8px 12px" }}>{s.nome_responsavel || "—"}</td>
                        <td style={{ padding: "8px 12px" }}>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            {isDraft && (
                              <button
                                style={{ ...sx.btn, padding: "4px 12px", fontSize: 11 }}
                                onClick={() => continueDraft(s)}
                              >
                                ✏️ Continuar
                              </button>
                            )}
                            <button
                              style={{ ...sx.btnSecondary, padding: "4px 10px", fontSize: 11 }}
                              onClick={() => {
                                const fd = s.form_data ?? {};
                                const fileEntries = Object.entries(fd.ups ?? {}).filter(
                                  ([, v]: any) => v?.path,
                                );
                                if (fileEntries.length === 0) {
                                  alert("Nenhum arquivo nesta submissão.");
                                  return;
                                }
                                downloadAttachment((fileEntries[0][1] as any).path);
                              }}
                            >
                              📎 1º arquivo
                            </button>
                          </div>
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* Histórico de versões */}
        {viewVersions && (
          <div style={{ ...sx.card, marginBottom: 24 }}>
            <div
              style={{
                background: C.blueDark,
                color: C.white,
                padding: "12px 20px",
                fontWeight: 700,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <span>🕑 Histórico de versões do rascunho</span>
              <button
                style={{ ...sx.btnSecondary, color: C.white, borderColor: "rgba(255,255,255,0.4)", fontSize: 12, padding: "5px 12px" }}
                onClick={loadVersions}
              >
                ↻ Atualizar
              </button>
            </div>
            <div style={{ padding: 20 }}>
              <p style={{ ...sx.hint, marginTop: 0, marginBottom: 14 }}>
                Cada salvamento gera uma versão. Reabra uma data anterior para restaurar aquele
                preenchimento antes do envio.
              </p>
              {loadingVersions ? (
                <p style={{ color: C.gray }}>Carregando…</p>
              ) : versions.length === 0 ? (
                <p style={{ color: C.gray }}>Nenhuma versão salva ainda.</p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {versions.map((v, i) => (
                    <div
                      key={v.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 12,
                        flexWrap: "wrap",
                        border: `1px solid ${C.border}`,
                        borderRadius: 6,
                        padding: "10px 14px",
                        background: i === 0 ? C.blueBg : C.white,
                      }}
                    >
                      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                        <span style={{ fontSize: 13, fontWeight: 600, color: C.text }}>
                          {new Date(v.created_at).toLocaleString("pt-BR", {
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                          {i === 0 && (
                            <span style={{ color: C.blue, fontSize: 11, marginLeft: 8 }}>
                              (mais recente)
                            </span>
                          )}
                        </span>
                        <span style={{ fontSize: 12, color: C.gray }}>
                          {v.label ?? "Versão"} • {v.orgao || "Órgão não informado"}
                        </span>
                      </div>
                      <button
                        style={{ ...sx.btnSecondary, fontSize: 12, padding: "6px 14px" }}
                        onClick={() => reopenVersion(v)}
                      >
                        ↩ Reabrir esta versão
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}


        {/* Resumo de erros do envio */}
        {formErrors.length > 0 && (
          <div
            style={{
              background: "#FFF1F0",
              border: `1px solid ${C.red}`,
              borderRadius: 8,
              padding: "16px 20px",
              marginBottom: 24,
              color: C.text,
            }}
          >
            <p style={{ margin: "0 0 8px", fontWeight: 700, color: C.red, fontSize: 14 }}>
              ⚠️ Não foi possível enviar — corrija {formErrors.length} item(ns):
            </p>
            <ul style={{ margin: 0, paddingLeft: 22, fontSize: 13, lineHeight: 1.8 }}>
              {formErrors.map((e) => (
                <li key={e.key}>{e.label}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Aviso informativo */}

        <div
          style={{
            background: C.blueLight,
            border: `1px solid ${C.border}`,
            borderRadius: 8,
            padding: "16px 20px",
            marginBottom: 24,
            fontSize: 13,
            lineHeight: 1.7,
            color: C.text,
          }}
        >
          <p style={{ margin: "0 0 8px", fontWeight: 700, color: C.blue }}>
            Envio de documentos comprobatórios — Prêmio CNJ de Qualidade 2026
          </p>
          <p style={{ margin: "0 0 6px" }}>
            A <strong>Portaria CNJ nº 471, de 18 de dezembro de 2025</strong>, instituiu e
            regulamentou o Prêmio CNJ de Qualidade referente aos anos de 2026 e 2027.
          </p>
          <p style={{ margin: "0 0 6px" }}>
            <strong>Período de envio:</strong> 1º a 10 de agosto de 2026. Será possível
            encaminhar apenas 1 (um) arquivo por pergunta. Para mais de um arquivo, utilize
            uma pasta compactada (.zip).
          </p>
          <p style={{ margin: 0 }}>
            Este é um <strong>formulário prévio</strong> para preparação interna dos
            documentos antes do envio oficial. Dúvidas:{" "}
            <strong>(61) 2326-5266 / 2326-5268</strong> ou{" "}
            <strong>premiocnjdequalidade@cnj.jus.br</strong>
          </p>
        </div>

        {/* Identificação do Respondente */}
        <div style={{ ...sx.card, marginBottom: 24 }}>
          <div style={{ background: C.blueDark, color: C.white, padding: "12px 20px" }}>
            <strong>Identificação do Respondente</strong>
          </div>
          <div style={{ ...sx.cardBody, gap: 20 }}>
            <div>
              <label style={sx.label}>
                Identifique o Órgão <span style={{ color: C.red }}>*</span>
              </label>
              <select
                value={orgao}
                onChange={(e) => setOrgao(e.target.value)}
                style={errKeys.has("orgao") ? { ...sx.select, borderColor: C.red, background: "#FFF7F6" } : sx.select}
              >

                <option value="">Selecione</option>
                {ORGAOS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              <div>
                <label style={sx.label}>
                  CPF do responsável pelo envio <span style={{ color: C.red }}>*</span>
                </label>
                <input
                  type="text"
                  value={cpf}
                  maxLength={14}
                  onChange={(e) => setCpf(formatCpf(e.target.value))}
                  placeholder="000.000.000-00"
                  style={errKeys.has("cpf") ? { ...sx.input, borderColor: C.red, background: "#FFF7F6" } : sx.input}
                />
              </div>
              <div>
                <label style={sx.label}>
                  Nome do responsável pelo envio <span style={{ color: C.red }}>*</span>
                </label>
                <input
                  type="text"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Nome completo"
                  style={errKeys.has("nome") ? { ...sx.input, borderColor: C.red, background: "#FFF7F6" } : sx.input}
                />
              </div>

            </div>

            <div>
              <label style={sx.label}>
                E-mail do responsável pelo envio <span style={{ color: C.red }}>*</span>
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@tribunal.jus.br"
                style={errKeys.has("email") ? { ...sx.input, maxWidth: 400, borderColor: C.red, background: "#FFF7F6" } : { ...sx.input, maxWidth: 400 }}
              />
            </div>
          </div>
        </div>

        {/* Título do Questionário */}
        <div style={{ padding: "12px 0 8px", marginBottom: 8 }}>
          <h2 style={{ color: C.blueDark, fontSize: 17, fontWeight: 700, margin: 0 }}>
            Questionário
          </h2>
          <p style={{ color: C.gray, fontSize: 13, margin: "4px 0 0" }}>
            Para cada questão, selecione Sim para habilitar o envio de documentação
            comprobatória.
          </p>
        </div>

        {/* SEÇÃO 1 */}
        <SectionCard
          num={1}
          artigo="Art. 9º, I"
          titulo="Priorização do Primeiro Grau de Jurisdição"
          refText="Resolução CNJ nº 219/2016 e Resolução CNJ nº 195/2014"
          sKey="s1"
          enabled={sec.s1}
          onToggle={(v) => setSect("s1", v)}
        >
          <div style={sx.subSection}>
            <DateField
              label="1.1 Informe a data da última atualização/publicação da Lei Orçamentária Anual no site do Tribunal:"
              value={fld["1.1"]}
              onChange={(v) => setF("1.1", v)}
              required
            />
          </div>
        </SectionCard>

        {/* SEÇÃO 2 */}
        <SectionCard
          num={2}
          artigo="Art. 9º, II"
          titulo="Gestão Participativa"
          refText="Resolução CNJ nº 221/2016 e Portaria CNJ nº 114/2016"
          sKey="s2"
          enabled={sec.s2}
          onToggle={(v) => setSect("s2", v)}
        >
          <div style={sx.subSection}>
            <FileField
              id="2.1"
              label="2.1 Anexe o Relatório de Gestão Participativa:"
              hint="Único relatório em PDF com a consolidação de todas as atividades realizadas."
              accept=".pdf"
              value={ups["2.1"]}
              onChange={(v) => setUp("2.1", v)}
            />
            <NumField
              label="2.2 Quantidade de magistrados(as) que participaram das reuniões (não computar audiência/consulta pública):"
              required
              value={fld["2.2"]}
              onChange={(v) => setF("2.2", v)}
              min={0}
            />
            <NumField
              label="2.3 Quantidade de servidores(as) que participaram das reuniões (não computar audiência/consulta pública):"
              required
              value={fld["2.3"]}
              onChange={(v) => setF("2.3", v)}
              min={0}
            />
          </div>
        </SectionCard>

        {/* SEÇÃO 3 */}
        <SectionCard
          num={3}
          artigo="Art. 9º, IV"
          titulo="Judicialização da Saúde"
          refText="Resolução CNJ nº 238/2016"
          sKey="s3"
          enabled={sec.s3}
          onToggle={(v) => setSect("s3", v)}
        >
          <div style={sx.subSection}>
            <FileField
              id="3.1"
              label="3.1 Anexe o ato de criação e instalação do NatJus:"
              value={ups["3.1"]}
              onChange={(v) => setUp("3.1", v)}
            />
            <FileField
              id="3.2"
              label="3.2 Anexe relatório que comprove a emissão de notas técnicas do NatJus nas ações de saúde suplementar:"
              hint="Conforme modelo em: cnj.jus.br/pesquisas-judiciarias/premio-cnj-de-qualidade/modelos_envio/"
              value={ups["3.2"]}
              onChange={(v) => setUp("3.2", v)}
            />
            <FileField
              id="3.3"
              label="3.3 Anexe relatório dos cursos de capacitação com magistrados(as) sobre Judicialização da Saúde:"
              hint="Conforme modelo em: cnj.jus.br/pesquisas-judiciarias/premio-cnj-de-qualidade/modelos_envio/"
              value={ups["3.3"]}
              onChange={(v) => setUp("3.3", v)}
            />
            <div>
              <label style={sx.label}>
                3.4 O tribunal possui unidade judiciária especializada na temática da saúde?{" "}
                <span style={{ color: C.red }}>*</span>
              </label>
              <div style={sx.radioRow}>
                {["Sim", "Não"].map((v) => (
                  <label key={v} style={sx.radioLabel}>
                    <input
                      type="radio"
                      name="s3unidade"
                      value={v}
                      checked={s3unidade === v}
                      onChange={() => setS3unidade(v)}
                    />
                    {v}
                  </label>
                ))}
              </div>
            </div>
            {s3unidade === "Sim" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 16, paddingLeft: 16, borderLeft: `2px solid ${C.border}` }}>
                <FileField
                  id="3.4.1"
                  label="3.4.1 Anexe ato normativo vigente de criação e instalação da unidade judiciária especializada: *"
                  value={ups["3.4.1"]}
                  onChange={(v) => setUp("3.4.1", v)}
                />
                <TextField
                  label="3.4.2 Informe o código/nome da unidade especializada registrada no MPM:"
                  required
                  hint="Informe a unidade, conforme o seguinte exemplo: [código da unidade] - [Nome da unidade]"
                  value={fld["3.4.2"]}
                  onChange={(v) => setF("3.4.2", v)}
                  placeholder="[código da unidade] - [Nome da unidade]"
                />
              </div>
            )}
            <FileField
              id="3.5"
              label="3.5 Anexe relatório que demonstre a realização das ações da Semana Nacional da Saúde:"
              hint="Conforme modelo em: cnj.jus.br/pesquisas-judiciarias/premio-cnj-de-qualidade/modelos_envio/"
              value={ups["3.5"]}
              onChange={(v) => setUp("3.5", v)}
            />
          </div>
        </SectionCard>

        {/* SEÇÃO 4 */}
        <SectionCard
          num={4}
          artigo="Art. 9º, V"
          titulo="Política de Prevenção e Enfrentamento do Assédio Moral, do Assédio Sexual e da Discriminação"
          refText="Resolução CNJ nº 351/2020"
          sKey="s4"
          enabled={sec.s4}
          onToggle={(v) => setSect("s4", v)}
        >
          <div style={sx.subSection}>
            <FileField
              id="4.1"
              label="4.1 Anexe relatório que contenha informações da campanha de orientação sobre assédio:"
              hint="Conforme modelo disponível no site do CNJ. Tamanho máximo: 50MB."
              maxMB={50}
              value={ups["4.1"]}
              onChange={(v) => setUp("4.1", v)}
            />
            <FileField
              id="4.2"
              label="4.2 Anexe relatório que indique as ações realizadas na semana de combate ao assédio:"
              value={ups["4.2"]}
              onChange={(v) => setUp("4.2", v)}
            />
            <FileField
              id="4.3"
              label="4.3 Anexe declaração assinada pelo(a) Secretário(a) de Gestão de Pessoas demonstrando as capacitações realizadas:"
              value={ups["4.3"]}
              onChange={(v) => setUp("4.3", v)}
            />
            <NumField
              label="4.4 Quantidade de servidores(as) ocupantes de cargos de chefia capacitados(as):"
              required
              value={fld["4.4"]}
              onChange={(v) => setF("4.4", v)}
              min={0}
            />
            <NumField
              label="4.5 Quantidade de magistrados(as) capacitados(as):"
              required
              value={fld["4.5"]}
              onChange={(v) => setF("4.5", v)}
              min={0}
            />
          </div>
        </SectionCard>

        {/* SEÇÃO 5 */}
        <SectionCard
          num={5}
          artigo="Art. 9º, VI"
          titulo="Gestão de Memória e de Gestão Documental"
          refText="Resolução CNJ nº 324/2020"
          sKey="s5"
          enabled={sec.s5}
          onToggle={(v) => setSect("s5", v)}
        >
          <div style={sx.subSection}>
            <FileField
              id="5.1"
              label="5.1 Anexe cópia da publicação do extrato de pelo menos dois editais de eliminação em diário oficial:"
              hint="Anexo F do Manual de Gestão Documental. Tamanho máximo: 50MB."
              maxMB={50}
              value={ups["5.1"]}
              onChange={(v) => setUp("5.1", v)}
            />
            <TextField
              label="5.2 Informe o link único do Portal com acesso ao inteiro teor de pelo menos dois editais de ciência de eliminação:"
              hint="Com listagens de eliminação (Anexo E) e termos de eliminação (Anexo G) — 3ª edição."
              value={fld["5.2"]}
              onChange={(v) => setF("5.2", v)}
              placeholder="https://"
            />
            <FileField
              id="5.3"
              label="5.3 Anexe ato normativo de instituição da unidade de Memória (Museu, Memorial ou Centro de Memória):"
              value={ups["5.3"]}
              onChange={(v) => setUp("5.3", v)}
            />
            <FileField
              id="5.4"
              label="5.4 Envie no máximo cinco fotos comprovando a existência do local:"
              hint="Imagem da entrada com identificação e imagem do espaço de exposição. Use .zip para múltiplas fotos."
              accept="image/*,.zip"
              value={ups["5.4"]}
              onChange={(v) => setUp("5.4", v)}
            />
            <TextField
              label="5.5 Informe link de acesso público ao ambiente virtual de preservação e divulgação de memória:"
              value={fld["5.5"]}
              onChange={(v) => setF("5.5", v)}
              placeholder="https://"
            />
          </div>
        </SectionCard>

        {/* SEÇÃO 6 */}
        <SectionCard
          num={6}
          artigo="Art. 9º, VII"
          titulo="Justiça Restaurativa"
          refText="Resolução CNJ nº 225/2016"
          sKey="s6"
          enabled={sec.s6}
          onToggle={(v) => setSect("s6", v)}
        >
          <div style={sx.subSection}>
            <FileField
              id="6.1"
              label="6.1 Anexe ato normativo de instituição do Núcleo de Justiça Restaurativa:"
              hint="Tamanho máximo: 50MB."
              maxMB={50}
              value={ups["6.1"]}
              onChange={(v) => setUp("6.1", v)}
            />
            <FileField
              id="6.2"
              label="6.2 Anexe declaração assinada pelo(a) Secretário(a) de Gestão de Pessoas demonstrando designação e capacitação dos servidores(as):"
              value={ups["6.2"]}
              onChange={(v) => setUp("6.2", v)}
            />
            <FileField
              id="6.3"
              label="6.3 Anexe o relatório com o mínimo de seis casos derivados e aceitos para tratamento restaurativo, anonimizados:"
              hint="Modelo disponível no site do CNJ. Tamanho máximo: 50MB."
              maxMB={50}
              value={ups["6.3"]}
              onChange={(v) => setUp("6.3", v)}
            />
          </div>
        </SectionCard>

        {/* SEÇÃO 7 */}
        <SectionCard
          num={7}
          artigo="Art. 9º, VIII"
          titulo="Instalar o Grupo de Monitoramento e Fiscalização dos Sistemas Carcerário e Socioeducativo (GMF)"
          refText="Resolução CNJ nº 96/2009 e Resolução CNJ nº 214/2015"
          sKey="s7"
          enabled={sec.s7}
          onToggle={(v) => setSect("s7", v)}
        >
          <div style={sx.subSection}>
            <FileField
              id="7.1"
              label="7.1 Anexe declaração que demonstre a designação de servidores(as) para apoio administrativo com lotação e atuação exclusiva no GMF:"
              hint="Tamanho máximo: 50MB."
              maxMB={50}
              value={ups["7.1"]}
              onChange={(v) => setUp("7.1", v)}
            />
            <FileField
              id="7.2"
              label="7.2 Anexe declaração assinada que demonstre a designação de equipe multiprofissional para atuar no GMF (saúde, educação e assistência social):"
              value={ups["7.2"]}
              onChange={(v) => setUp("7.2", v)}
            />
          </div>
        </SectionCard>

        {/* SEÇÃO 8 */}
        <SectionCard
          num={8}
          artigo="Art. 9º, X"
          titulo="Política Nacional de Incentivo à Participação Institucional Feminina no Poder Judiciário"
          refText="Resolução CNJ nº 255/2018"
          sKey="s8"
          enabled={sec.s8}
          onToggle={(v) => setSect("s8", v)}
        >
          <div style={sx.subSection}>
            <p style={{ ...sx.hint, color: C.blue, fontWeight: 600, margin: 0 }}>
              Promoção por merecimento para o 2º grau (referência: 1º/8/2025 a 31/7/2026):
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <NumField label="8.1.1 Magistradas inscritas (promoção por merecimento):" required value={fld["8.1.1"]} onChange={(v) => setF("8.1.1", v)} min={0} />
              <NumField label="8.1.2 Magistradas promovidas por merecimento:" required value={fld["8.1.2"]} onChange={(v) => setF("8.1.2", v)} min={0} />
              <NumField label="8.1.3 Magistrados inscritos (promoção por merecimento):" required value={fld["8.1.3"]} onChange={(v) => setF("8.1.3", v)} min={0} />
              <NumField label="8.1.4 Magistrados promovidos por merecimento:" required value={fld["8.1.4"]} onChange={(v) => setF("8.1.4", v)} min={0} />
            </div>

            <div>
              <label style={sx.label}>
                8.2 Foi realizado concurso para magistratura no período de 1º/8/2025 a 31/7/2026?{" "}
                <span style={{ color: C.red }}>*</span>
              </label>
              <div style={sx.radioRow}>
                {["Sim", "Não"].map((v) => (
                  <label key={v} style={sx.radioLabel}>
                    <input
                      type="radio"
                      name="s8concurso"
                      value={v}
                      checked={s8concurso === v}
                      onChange={() => setS8concurso(v)}
                    />
                    {v}
                  </label>
                ))}
              </div>
            </div>

            {s8concurso === "Sim" && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <NumField label="8.2.1 Nº de mulheres nomeadas para bancas de concurso:" hint="Titulares e suplentes." required value={fld["8.2.1"]} onChange={(v) => setF("8.2.1", v)} min={0} />
                <NumField label="8.2.2 Nº de homens nomeados para bancas de concurso:" hint="Titulares e suplentes." required value={fld["8.2.2"]} onChange={(v) => setF("8.2.2", v)} min={0} />
              </div>
            )}

            <p style={{ ...sx.hint, color: C.blue, fontWeight: 600, margin: 0 }}>
              Designação para cargos na alta administração (situação em 31/7/2026 — sem dupla contagem):
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              {[
                ["8.3.1", "Magistradas — juíza auxiliar da presidência:"],
                ["8.3.2", "Magistrados — juiz auxiliar da presidência:"],
                ["8.3.3", "Magistradas — juíza auxiliar da vice-presidência:"],
                ["8.3.4", "Magistrados — juiz auxiliar da vice-presidência:"],
                ["8.3.5", "Magistradas — juíza auxiliar da corregedoria:"],
                ["8.3.6", "Magistrados — juiz auxiliar da corregedoria:"],
                ["8.3.7", "Magistradas — diretora de escola judicial:"],
                ["8.3.8", "Magistrados — diretor de escola judicial:"],
                ["8.3.9", "Magistradas — ouvidora (incl. ouvidoria da mulher):"],
                ["8.3.10", "Magistrados — ouvidor (incl. ouvidoria da mulher):"],
              ].map(([k, lbl]) => (
                <NumField key={k} label={`${k} ${lbl}`} required value={fld[k]} onChange={(v) => setF(k, v)} min={0} />
              ))}
            </div>

            <p style={{ ...sx.hint, color: C.blue, fontWeight: 600, margin: 0 }}>
              Designação para cortes eleitorais (membros titulares e substitutos):
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              {[
                ["8.4.1", "Magistradas designadas pelo TJ/TRF para Cortes Regionais Eleitorais:"],
                ["8.4.2", "Magistrados designados pelo TJ/TRF para Cortes Regionais Eleitorais:"],
                ["8.4.3", "Magistradas inscritas para compor Cortes Regionais Eleitorais:"],
                ["8.4.4", "Magistrados inscritos para compor Cortes Regionais Eleitorais:"],
              ].map(([k, lbl]) => (
                <NumField key={k} label={`${k} ${lbl}`} required value={fld[k]} onChange={(v) => setF(k, v)} min={0} />
              ))}
            </div>
          </div>
        </SectionCard>

        {/* SEÇÃO 9 */}
        <SectionCard
          num={9}
          artigo="Art. 9º, XI"
          titulo="Instalar os Centros Especializados de Atenção às Vítimas de Crimes e Atos Infracionais"
          refText="Resolução CNJ nº 253/2018"
          sKey="s9"
          enabled={sec.s9}
          onToggle={(v) => setSect("s9", v)}
        >
          <div style={sx.subSection}>
            <FileField id="9.1" label="9.1 Anexe ato normativo que instituiu o Centro Especializado (art. 2º da Resolução CNJ nº 253/2018):" value={ups["9.1"]} onChange={(v) => setUp("9.1", v)} />
            <FileField id="9.2" label="9.2 Anexe relatório de atividades com horário de funcionamento, canais de contato, ações de divulgação e quantidade de atendimentos:" hint="Modelo disponível no site do CNJ. Tamanho máximo: 50MB." maxMB={50} value={ups["9.2"]} onChange={(v) => setUp("9.2", v)} />
            <FileField id="9.3" label="9.3 Anexe declaração assinada pelo(a) Secretário(a) de Gestão de Pessoas com a designação da equipe multiprofissional:" value={ups["9.3"]} onChange={(v) => setUp("9.3", v)} />
          </div>
        </SectionCard>

        {/* SEÇÃO 10 */}
        <SectionCard
          num={10}
          artigo="Art. 9º, XII"
          titulo="Acessibilidade e Inclusão"
          refText="Resolução CNJ nº 401/2021"
          sKey="s10"
          enabled={sec.s10}
          onToggle={(v) => setSect("s10", v)}
        >
          <div style={sx.subSection}>
            <FileField id="10.1" label="10.1 Anexe relatório da capacitação realizada (data, conteúdo, carga horária, vagas, pessoas capacitadas, lista de certificados):" hint="Tamanho máximo: 50MB." maxMB={50} value={ups["10.1"]} onChange={(v) => setUp("10.1", v)} />
            <NumField label="10.2 Nº de magistrados(as) capacitados(as) em acessibilidade e inclusão:" required value={fld["10.2"]} onChange={(v) => setF("10.2", v)} min={0} />
            <NumField label="10.3 Nº de servidores(as) capacitados(as) em acessibilidade e inclusão:" required value={fld["10.3"]} onChange={(v) => setF("10.3", v)} min={0} />
          </div>
        </SectionCard>

        {/* SEÇÃO 11 */}
        <SectionCard
          num={11}
          artigo="Art. 9º, XIII"
          titulo="Capacitação em direitos humanos, gênero, raça e etnia"
          refText="Resolução CNJ nº 492/2023"
          sKey="s11"
          enabled={sec.s11}
          onToggle={(v) => setSect("s11", v)}
        >
          <div style={sx.subSection}>
            <FileField id="11.1" label="11.1 Anexe documentação da capacitação conforme Resolução CNJ nº 492/2023 (data, conteúdo, carga horária, vagas, pessoas, lista de certificados):" hint="Mínimo 12h-aula, podendo ser cumprido em mais de um curso para os mesmos participantes. Modelo disponível no site do CNJ." value={ups["11.1"]} onChange={(v) => setUp("11.1", v)} />
          </div>
        </SectionCard>

        {/* SEÇÃO 12 */}
        <SectionCard
          num={12}
          artigo="Art. 9º, XIV"
          titulo="Capacitação de facilitadores(as) para programas de reflexão de autores de violência doméstica"
          refText="Recomendação CNJ nº 124/2022"
          sKey="s12"
          enabled={sec.s12}
          onToggle={(v) => setSect("s12", v)}
        >
          <div style={sx.subSection}>
            <FileField id="12.1" label="12.1 Anexe documentação com lista de curso(s), datas, conteúdos, carga horária, vagas e lista de facilitadores(as) certificados(as):" hint="Mínimo 12h-aula. Modelo disponível no site do CNJ." value={ups["12.1"]} onChange={(v) => setUp("12.1", v)} />
          </div>
        </SectionCard>

        {/* SEÇÃO 13 */}
        <SectionCard
          num={13}
          artigo="Art. 9º, XV"
          titulo="Estruturação de juizados de violência doméstica e familiar contra a mulher"
          refText="Resolução CNJ nº 254/2018"
          sKey="s13"
          enabled={sec.s13}
          onToggle={(v) => setSect("s13", v)}
        >
          <div style={sx.subSection}>
            <div>
              <label style={sx.label}>
                13.1 Informe a(s) ação(ões) realizada(s) para cumprimento do requisito:{" "}
                <span style={{ color: C.red }}>*</span>
              </label>
              {[
                { val: "A", lbl: "Criação/instalação ou transformação de unidade em vara/juizado com competência exclusiva em violência doméstica e familiar contra a mulher, com equipe multidisciplinar" },
                { val: "B", lbl: "Nova disponibilização de equipe multidisciplinar para unidade com competência em violência doméstica (art. 29 da Lei nº 11.340/2006)" },
                { val: "C", lbl: "Ampliação do quadro de profissionais especializados de equipe multidisciplinar existente" },
                { val: "D", lbl: "Implementação/manutenção de Cadastro Eletrônico de Profissionais (Banco de Credenciados) para nomeação imediata" },
              ].map(({ val, lbl }) => (
                <label
                  key={val}
                  style={{
                    display: "flex",
                    gap: 8,
                    alignItems: "flex-start",
                    marginBottom: 8,
                    cursor: "pointer",
                    fontSize: 13,
                    color: C.text,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={s13acoes.includes(val)}
                    onChange={(e) =>
                      setS13acoes((p) =>
                        e.target.checked ? [...p, val] : p.filter((x) => x !== val),
                      )
                    }
                    style={{ marginTop: 2, accentColor: C.blue }}
                  />
                  <span>{lbl}</span>
                </label>
              ))}
            </div>

            {s13acoes.includes("A") && (
              <>
                <FileField id="13.1.1" label="13.1.1 Envie ato normativo de criação ou transformação da unidade, com comprovação de instalação:" value={ups["13.1.1"]} onChange={(v) => setUp("13.1.1", v)} />
                <TextField label="13.1.2 Informe o código do MPM que identifique a unidade criada/transformada:" value={fld["13.1.2"]} onChange={(v) => setF("13.1.2", v)} placeholder="Código MPM" />
              </>
            )}
            {(s13acoes.includes("A") || s13acoes.includes("B")) && (
              <FileField id="13.1.3" label="13.1.3 Anexe declaração da Coordenadoria Estadual da Mulher com a unidade e lista da equipe multidisciplinar:" value={ups["13.1.3"]} onChange={(v) => setUp("13.1.3", v)} />
            )}
            {(s13acoes.includes("B") || s13acoes.includes("C")) && (
              <FileField id="13.1.4" label="13.1.4 Anexe ato administrativo que demonstre a designação dos(as) profissionais (nome, cargo, função e lotação):" value={ups["13.1.4"]} onChange={(v) => setUp("13.1.4", v)} />
            )}
            {s13acoes.includes("D") && (
              <FileField id="13.1.5" label="13.1.5 Anexe relatório com link do cadastro, número de profissionais por categoria, nomeações e unidades atendidas:" hint="Formato pré-definido pelo CNJ." value={ups["13.1.5"]} onChange={(v) => setUp("13.1.5", v)} />
            )}
          </div>
        </SectionCard>

        {/* SEÇÃO 14 */}
        <SectionCard
          num={14}
          artigo="Art. 9º, XVI"
          titulo="Redução das desigualdades e inclusão social no mercado de trabalho de mulheres de grupos vulneráveis"
          refText="Resolução CNJ nº 497/2023"
          sKey="s14"
          enabled={sec.s14}
          onToggle={(v) => setSect("s14", v)}
        >
          <div style={sx.subSection}>
            <NumField label="14.1 Nº de contratos vigentes COM cláusula de reserva de vagas (exceto os com menos de 25 vagas):" required value={fld["14.1"]} onChange={(v) => setF("14.1", v)} min={0} max={9999} />
            <TextField label="14.1.1 Informe o link para acesso aos contratos contabilizados em 14.1:" required value={fld["14.1.1"]} onChange={(v) => setF("14.1.1", v)} placeholder="https://" />
            <NumField label="14.2 Nº de contratos vigentes SEM cláusula de reserva de vagas (exceto os com menos de 25 vagas):" required value={fld["14.2"]} onChange={(v) => setF("14.2", v)} min={0} max={9999} />
            <TextField label="14.2.1 Informe o link para acesso aos contratos contabilizados em 14.2:" required value={fld["14.2.1"]} onChange={(v) => setF("14.2.1", v)} placeholder="https://" />
            <NumField label="14.3 Nº de contratos vigentes com MENOS DE 25 VAGAS (independentemente de cláusula de reserva):" required value={fld["14.3"]} onChange={(v) => setF("14.3", v)} min={0} max={9999} />
            <TextField label="14.3.1 Informe o link para acesso aos contratos contabilizados em 14.3:" required value={fld["14.3.1"]} onChange={(v) => setF("14.3.1", v)} placeholder="https://" />
          </div>
        </SectionCard>

        {/* SEÇÃO 15 */}
        <SectionCard
          num={15}
          artigo="Art. 9º, XVII"
          titulo="Ações voltadas à aposentadoria de magistrados(as)"
          refText="Resolução CNJ nº 526/2023"
          sKey="s15"
          enabled={sec.s15}
          onToggle={(v) => setSect("s15", v)}
        >
          <div style={sx.subSection}>
            <FileField id="15.1" label="15.1 Anexe ato normativo que institui o Programa de Preparação para a Aposentadoria (PPA):" value={ups["15.1"]} onChange={(v) => setUp("15.1", v)} />
          </div>
        </SectionCard>

        {/* SEÇÃO 16 */}
        <SectionCard
          num={16}
          artigo="Art. 9º, XVIII"
          titulo="Protocolo Integrado de Prevenção e Segurança contra a Violência Doméstica praticada em face de Magistradas e Servidoras"
          refText="Resolução CNJ nº 102/2021"
          sKey="s16"
          enabled={sec.s16}
          onToggle={(v) => setSect("s16", v)}
        >
          <div style={sx.subSection}>
            <FileField id="16.1" label="16.1 Anexe ato normativo que instituiu o programa de prevenção e segurança para magistradas e servidoras:" value={ups["16.1"]} onChange={(v) => setUp("16.1", v)} />
            <FileField id="16.2" label="16.2 Anexe relatório da campanha (plano de comunicação, link das notícias e descrição do evento):" hint="São aceitos programas/ações em parceria. Modelo disponível no site do CNJ." value={ups["16.2"]} onChange={(v) => setUp("16.2", v)} />
          </div>
        </SectionCard>

        {/* SEÇÃO 17 */}
        <SectionCard
          num={17}
          artigo="Art. 9º, XIX"
          titulo="Capacitação das Equipes Técnicas Multiprofissionais"
          refText="Provimento CNJ nº 165/2024"
          sKey="s17"
          enabled={sec.s17}
          onToggle={(v) => setSect("s17", v)}
        >
          <div style={sx.subSection}>
            <FileField id="17.1" label="17.1 Envie relatório (formato CNJ) das capacitações realizadas (cursos, datas, conteúdos, carga horária, vagas e lista de certificados):" value={ups["17.1"]} onChange={(v) => setUp("17.1", v)} />
          </div>
        </SectionCard>

        {/* SEÇÃO 18 */}
        <SectionCard
          num={18}
          artigo="Art. 9º, XXI"
          titulo="Adoção e Acolhimento"
          sKey="s18"
          enabled={sec.s18}
          onToggle={(v) => setSect("s18", v)}
        >
          <div style={sx.subSection}>
            <FileField id="18.1" label="18.1 Anexe ato normativo vigente que instituiu o GTI, com participação do Poder Judiciário:" hint="Caso editado por outro órgão, incluir a participação do Poder Judiciário." value={ups["18.1"]} onChange={(v) => setUp("18.1", v)} />
            <FileField id="18.2" label="18.2 Anexe o relatório de atividades (formato CNJ) contendo as ações realizadas:" value={ups["18.2"]} onChange={(v) => setUp("18.2", v)} />
          </div>
        </SectionCard>

        {/* SEÇÃO 19 */}
        <SectionCard
          num={19}
          artigo="Art. 9º, XXII"
          titulo="Política Judiciária sobre Pessoas Idosas e suas interseccionalidades"
          refText="Resolução CNJ nº 520/2023"
          sKey="s19"
          enabled={sec.s19}
          onToggle={(v) => setSect("s19", v)}
        >
          <div style={sx.subSection}>
            <FileField id="19.1" label="19.1 Anexe ato normativo que instituiu o Grupo de Trabalho/Comitê Gestor:" value={ups["19.1"]} onChange={(v) => setUp("19.1", v)} />
            <FileField id="19.2" label="19.2 Anexe o relatório de atividades com a descrição das ações realizadas:" hint="Formato previamente definido pelo CNJ." value={ups["19.2"]} onChange={(v) => setUp("19.2", v)} />
          </div>
        </SectionCard>

        {/* SEÇÃO 20 */}
        <SectionCard
          num={20}
          artigo="Art. 9º, XXIV"
          titulo="Sistema Interamericano de Direitos Humanos (SIDH)"
          sKey="s20"
          enabled={sec.s20}
          onToggle={(v) => setSect("s20", v)}
        >
          <div style={sx.subSection}>
            <div>
              <label style={sx.label}>
                20.1 Informe os links do portal do tribunal que dão acesso à Comissão IDH, à Corte IDH e a seus repositórios de jurisprudência:
              </label>
              {s20links.map((lnk, i) => (
                <div key={i} style={{ display: "flex", gap: 8, marginBottom: 8, alignItems: "center" }}>
                  <input
                    type="text"
                    value={lnk}
                    onChange={(e) => {
                      const updated = [...s20links];
                      updated[i] = e.target.value;
                      setS20links(updated);
                    }}
                    placeholder="https://"
                    style={{ ...sx.input, flex: 1 }}
                  />
                  {s20links.length > 1 && (
                    <button
                      style={{ ...sx.btnSecondary, padding: "6px 10px", color: C.red, borderColor: C.red }}
                      onClick={() => setS20links((p) => p.filter((_, j) => j !== i))}
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
              <button
                style={{ ...sx.btnSecondary, fontSize: 12, padding: "6px 14px" }}
                onClick={() => setS20links((p) => [...p, ""])}
              >
                + Adicionar linha
              </button>
            </div>
            <FileField id="20.2" label="20.2 Anexe relatório (formato CNJ) com cursos ofertados, datas, conteúdos, carga horária, vagas, pessoas capacitadas e lista de certificados:" value={ups["20.2"]} onChange={(v) => setUp("20.2", v)} />
          </div>
        </SectionCard>

        {/* SEÇÃO 21 */}
        <SectionCard
          num={21}
          artigo="Art. 9º, XXV"
          titulo="Pena Justa — Fluxos para casos de tortura, maus-tratos e óbito de pessoas privadas de liberdade"
          sKey="s21"
          enabled={sec.s21}
          onToggle={(v) => setSect("s21", v)}
        >
          <div style={sx.subSection}>
            <FileField id="21.1" label="21.1 Anexe ato normativo que apresente os fluxos para casos de tortura, maus-tratos e óbito de pessoas privadas de liberdade:" value={ups["21.1"]} onChange={(v) => setUp("21.1", v)} />
          </div>
        </SectionCard>

        {/* SEÇÃO 22 */}
        <SectionCard
          num={22}
          artigo="Art. 9º, XXV (alínea c)"
          titulo="Pena Justa — Política Antimanicomial"
          sKey="s22"
          enabled={sec.s22}
          onToggle={(v) => setSect("s22", v)}
        >
          <div style={sx.subSection}>
            <FileField id="22.1" label="22.1 Anexe ato normativo com procedimentos de porta de entrada, desinstitucionalização e atribuições de cada órgão competente:" value={ups["22.1"]} onChange={(v) => setUp("22.1", v)} />
          </div>
        </SectionCard>

        {/* SEÇÃO 23 */}
        <SectionCard
          num={23}
          artigo="Art. 9º, XXV (alínea d)"
          titulo="Pena Justa — Cursos de Formação"
          sKey="s23"
          enabled={sec.s23}
          onToggle={(v) => setSect("s23", v)}
        >
          <div style={sx.subSection}>
            <FileField id="23.1" label="23.1 Anexe relatório (formato CNJ) com data, conteúdos, carga horária, vagas, material didático e lista de certificados:" hint="Mínimo de 12h-aula. A carga horária pode ser cumprida em mais de um curso para os mesmos participantes." value={ups["23.1"]} onChange={(v) => setUp("23.1", v)} />
            <FileField id="23.2" label="23.2 Envie plano pedagógico/curricular da Escola aprovado pela direção, com ementas que abordem os temas:" value={ups["23.2"]} onChange={(v) => setUp("23.2", v)} />
          </div>
        </SectionCard>

        {/* SEÇÃO 24 */}
        <SectionCard
          num={24}
          artigo="Art. 10, XIV"
          titulo="Audiências concentradas para reavaliação de medidas socioeducativas de internação e semiliberdade"
          sKey="s24"
          enabled={sec.s24}
          onToggle={(v) => setSect("s24", v)}
        >
          <div style={sx.subSection}>
            <FileField id="24.1" label="24.1 Anexe ato normativo de regulamentação das audiências concentradas (Recomendação CNJ nº 98/2021):" value={ups["24.1"]} onChange={(v) => setUp("24.1", v)} />
          </div>
        </SectionCard>

        {/* Barra de envio */}
        <div
          style={{
            background: C.white,
            border: `1px solid ${C.border}`,
            borderRadius: 8,
            padding: "20px 24px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 16,
            flexWrap: "wrap",
            marginTop: 8,
          }}
        >
          <div style={{ fontSize: 13, color: C.gray, lineHeight: 1.5 }}>
            Ao enviar, confirmo que as informações e documentos são verídicos.
            <br />
            <strong style={{ color: C.blue }}>Período de envio:</strong> 1º a 10 de agosto de 2026.
          </div>
          <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <button
              style={{ ...sx.btnSecondary, fontSize: 14, padding: "11px 22px", opacity: saveStatus === "saving" ? 0.7 : 1 }}
              onClick={saveDraftNow}
              disabled={saveStatus === "saving"}
            >
              {saveStatus === "saving" ? "Salvando…" : "💾 Salvar rascunho"}
            </button>
            <button
              style={{ ...sx.btn, fontSize: 15, padding: "12px 32px", opacity: submitting ? 0.7 : 1 }}
              onClick={handleSubmit}
              disabled={submitting}
            >
              {submitting ? "Enviando…" : "✓ Enviar formulário"}
            </button>
          </div>
        </div>

      </main>
    </div>
  );

  return (
    <MainLayout
      title="Formulário Prévio de Envio"
      subtitle="Prêmio CNJ de Qualidade 2026 — preparação dos documentos comprobatórios"
    >
      {content}
    </MainLayout>
  );
}
