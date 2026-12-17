-- Criar enum para perfis de usuário
CREATE TYPE public.app_role AS ENUM ('administrador', 'gestor_unidade', 'consulta');

-- Criar enum para status de ação
CREATE TYPE public.status_acao AS ENUM ('planejada', 'em_execucao', 'concluida', 'atrasada');

-- Criar enum para status de evidência
CREATE TYPE public.status_evidencia AS ENUM ('validada', 'pendente');

-- Criar enum para eixos CNJ
CREATE TYPE public.eixo_cnj AS ENUM ('governanca', 'produtividade', 'transparencia', 'tecnologia', 'sustentabilidade');

-- Criar tabela de perfis de usuário
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
    nome TEXT NOT NULL,
    email TEXT NOT NULL,
    unidade TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Criar tabela de roles separada (segurança)
CREATE TABLE public.user_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    role app_role NOT NULL DEFAULT 'consulta',
    UNIQUE (user_id, role)
);

-- Criar tabela de ações
CREATE TABLE public.acoes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    eixo eixo_cnj NOT NULL,
    criterio TEXT NOT NULL,
    subcriterio TEXT,
    descricao TEXT NOT NULL,
    unidade_responsavel TEXT NOT NULL,
    responsavel TEXT NOT NULL,
    prazo_inicial DATE NOT NULL,
    prazo_final DATE NOT NULL,
    status status_acao NOT NULL DEFAULT 'planejada',
    percentual_execucao INTEGER NOT NULL DEFAULT 0 CHECK (percentual_execucao >= 0 AND percentual_execucao <= 100),
    observacoes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Criar tabela de evidências
CREATE TABLE public.evidencias (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    acao_id UUID REFERENCES public.acoes(id) ON DELETE CASCADE NOT NULL,
    nome_arquivo TEXT NOT NULL,
    tipo_arquivo TEXT NOT NULL,
    url TEXT NOT NULL,
    status status_evidencia NOT NULL DEFAULT 'pendente',
    data_envio TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    responsavel TEXT NOT NULL,
    observacoes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Criar tabela de indicadores
CREATE TABLE public.indicadores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome TEXT NOT NULL,
    descricao TEXT NOT NULL,
    meta NUMERIC NOT NULL,
    valor_atual NUMERIC NOT NULL DEFAULT 0,
    unidade TEXT NOT NULL,
    eixo eixo_cnj NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Criar tabela de evolução de indicadores
CREATE TABLE public.indicadores_evolucao (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    indicador_id UUID REFERENCES public.indicadores(id) ON DELETE CASCADE NOT NULL,
    mes TEXT NOT NULL,
    valor NUMERIC NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Habilitar RLS em todas as tabelas
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.acoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evidencias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.indicadores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.indicadores_evolucao ENABLE ROW LEVEL SECURITY;

-- Função para verificar role (security definer para evitar recursão)
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- Políticas para profiles
CREATE POLICY "Usuários podem ver seu próprio perfil"
ON public.profiles FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Admins podem ver todos os perfis"
ON public.profiles FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'administrador'));

CREATE POLICY "Usuários podem atualizar seu próprio perfil"
ON public.profiles FOR UPDATE
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Sistema pode inserir perfis"
ON public.profiles FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Políticas para user_roles
CREATE POLICY "Usuários podem ver seu próprio role"
ON public.user_roles FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Admins podem gerenciar roles"
ON public.user_roles FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'administrador'));

-- Políticas para ações (leitura para todos autenticados, edição para admins)
CREATE POLICY "Usuários autenticados podem ver ações"
ON public.acoes FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Admins podem gerenciar ações"
ON public.acoes FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'administrador'));

-- Políticas para evidências
CREATE POLICY "Usuários autenticados podem ver evidências"
ON public.evidencias FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Admins podem gerenciar evidências"
ON public.evidencias FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'administrador'));

-- Políticas para indicadores
CREATE POLICY "Usuários autenticados podem ver indicadores"
ON public.indicadores FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Admins podem gerenciar indicadores"
ON public.indicadores FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'administrador'));

-- Políticas para indicadores_evolucao
CREATE POLICY "Usuários autenticados podem ver evolução"
ON public.indicadores_evolucao FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Admins podem gerenciar evolução"
ON public.indicadores_evolucao FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'administrador'));

-- Trigger para atualizar updated_at
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_profiles_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_acoes_updated_at
BEFORE UPDATE ON public.acoes
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_indicadores_updated_at
BEFORE UPDATE ON public.indicadores
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Trigger para criar perfil automaticamente após signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (user_id, nome, email)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', 'Usuário'),
        NEW.email
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();