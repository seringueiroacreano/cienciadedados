export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      acoes: {
        Row: {
          artigo: string | null
          created_at: string
          criterio: string
          descricao: string
          eixo: Database["public"]["Enums"]["eixo_cnj"]
          id: string
          observacoes: string | null
          percentual_execucao: number
          prazo_final: string
          prazo_inicial: string
          requisito_atual: string | null
          responsavel: string
          status: Database["public"]["Enums"]["status_acao"]
          subcriterio: string | null
          unidade_responsavel: string
          updated_at: string
        }
        Insert: {
          artigo?: string | null
          created_at?: string
          criterio: string
          descricao: string
          eixo: Database["public"]["Enums"]["eixo_cnj"]
          id?: string
          observacoes?: string | null
          percentual_execucao?: number
          prazo_final: string
          prazo_inicial: string
          requisito_atual?: string | null
          responsavel: string
          status?: Database["public"]["Enums"]["status_acao"]
          subcriterio?: string | null
          unidade_responsavel: string
          updated_at?: string
        }
        Update: {
          artigo?: string | null
          created_at?: string
          criterio?: string
          descricao?: string
          eixo?: Database["public"]["Enums"]["eixo_cnj"]
          id?: string
          observacoes?: string | null
          percentual_execucao?: number
          prazo_final?: string
          prazo_inicial?: string
          requisito_atual?: string | null
          responsavel?: string
          status?: Database["public"]["Enums"]["status_acao"]
          subcriterio?: string | null
          unidade_responsavel?: string
          updated_at?: string
        }
        Relationships: []
      }
      agenda_events: {
        Row: {
          all_day: boolean | null
          color: string | null
          created_at: string | null
          created_by: string
          description: string | null
          end_time: string
          id: string
          location: string | null
          meeting_link: string | null
          recurrence: string | null
          reminder_minutes: number | null
          start_time: string
          title: string
          updated_at: string | null
        }
        Insert: {
          all_day?: boolean | null
          color?: string | null
          created_at?: string | null
          created_by: string
          description?: string | null
          end_time: string
          id?: string
          location?: string | null
          meeting_link?: string | null
          recurrence?: string | null
          reminder_minutes?: number | null
          start_time: string
          title: string
          updated_at?: string | null
        }
        Update: {
          all_day?: boolean | null
          color?: string | null
          created_at?: string | null
          created_by?: string
          description?: string | null
          end_time?: string
          id?: string
          location?: string | null
          meeting_link?: string | null
          recurrence?: string | null
          reminder_minutes?: number | null
          start_time?: string
          title?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      agenda_invites: {
        Row: {
          created_at: string | null
          email: string
          event_id: string
          id: string
          name: string | null
          responded_at: string | null
          status: string | null
          token: string | null
        }
        Insert: {
          created_at?: string | null
          email: string
          event_id: string
          id?: string
          name?: string | null
          responded_at?: string | null
          status?: string | null
          token?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string
          event_id?: string
          id?: string
          name?: string | null
          responded_at?: string | null
          status?: string | null
          token?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agenda_invites_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "agenda_events"
            referencedColumns: ["id"]
          },
        ]
      }
      allowed_emails: {
        Row: {
          added_by: string | null
          created_at: string
          email: string
          id: string
        }
        Insert: {
          added_by?: string | null
          created_at?: string
          email: string
          id?: string
        }
        Update: {
          added_by?: string | null
          created_at?: string
          email?: string
          id?: string
        }
        Relationships: []
      }
      cnj_documentos: {
        Row: {
          created_at: string
          id: string
          item_id: string
          nome_arquivo: string
          storage_path: string
          tamanho_bytes: number | null
          tipo_arquivo: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          item_id: string
          nome_arquivo: string
          storage_path: string
          tamanho_bytes?: number | null
          tipo_arquivo?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string
          nome_arquivo?: string
          storage_path?: string
          tamanho_bytes?: number | null
          tipo_arquivo?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      cnj_submission_versions: {
        Row: {
          cpf_responsavel: string | null
          created_at: string
          email_responsavel: string | null
          form_data: Json
          id: string
          label: string | null
          nome_responsavel: string | null
          orgao: string | null
          submission_id: string | null
          user_id: string
        }
        Insert: {
          cpf_responsavel?: string | null
          created_at?: string
          email_responsavel?: string | null
          form_data?: Json
          id?: string
          label?: string | null
          nome_responsavel?: string | null
          orgao?: string | null
          submission_id?: string | null
          user_id?: string
        }
        Update: {
          cpf_responsavel?: string | null
          created_at?: string
          email_responsavel?: string | null
          form_data?: Json
          id?: string
          label?: string | null
          nome_responsavel?: string | null
          orgao?: string | null
          submission_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cnj_submission_versions_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "cnj_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      cnj_submissions: {
        Row: {
          cpf_responsavel: string | null
          created_at: string
          email_responsavel: string | null
          form_data: Json
          id: string
          nome_responsavel: string | null
          orgao: string | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          cpf_responsavel?: string | null
          created_at?: string
          email_responsavel?: string | null
          form_data?: Json
          id?: string
          nome_responsavel?: string | null
          orgao?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          cpf_responsavel?: string | null
          created_at?: string
          email_responsavel?: string | null
          form_data?: Json
          id?: string
          nome_responsavel?: string | null
          orgao?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      evidencias: {
        Row: {
          acao_id: string
          artigo: string | null
          created_at: string
          data_envio: string
          id: string
          nome_arquivo: string
          observacoes: string | null
          requisito_atual: string | null
          responsavel: string
          status: Database["public"]["Enums"]["status_evidencia"]
          tipo_arquivo: string
          unidade_responsavel: string | null
          url: string
        }
        Insert: {
          acao_id: string
          artigo?: string | null
          created_at?: string
          data_envio?: string
          id?: string
          nome_arquivo: string
          observacoes?: string | null
          requisito_atual?: string | null
          responsavel: string
          status?: Database["public"]["Enums"]["status_evidencia"]
          tipo_arquivo: string
          unidade_responsavel?: string | null
          url: string
        }
        Update: {
          acao_id?: string
          artigo?: string | null
          created_at?: string
          data_envio?: string
          id?: string
          nome_arquivo?: string
          observacoes?: string | null
          requisito_atual?: string | null
          responsavel?: string
          status?: Database["public"]["Enums"]["status_evidencia"]
          tipo_arquivo?: string
          unidade_responsavel?: string | null
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "evidencias_acao_id_fkey"
            columns: ["acao_id"]
            isOneToOne: false
            referencedRelation: "acoes"
            referencedColumns: ["id"]
          },
        ]
      }
      indicadores: {
        Row: {
          artigo: string | null
          created_at: string
          descricao: string
          eixo: Database["public"]["Enums"]["eixo_cnj"]
          id: string
          meta: number
          nome: string
          painel_url: string | null
          polaridade: string
          requisito_atual: string | null
          unidade: string
          updated_at: string
          valor_atual: number
        }
        Insert: {
          artigo?: string | null
          created_at?: string
          descricao: string
          eixo: Database["public"]["Enums"]["eixo_cnj"]
          id?: string
          meta: number
          nome: string
          painel_url?: string | null
          polaridade?: string
          requisito_atual?: string | null
          unidade: string
          updated_at?: string
          valor_atual?: number
        }
        Update: {
          artigo?: string | null
          created_at?: string
          descricao?: string
          eixo?: Database["public"]["Enums"]["eixo_cnj"]
          id?: string
          meta?: number
          nome?: string
          painel_url?: string | null
          polaridade?: string
          requisito_atual?: string | null
          unidade?: string
          updated_at?: string
          valor_atual?: number
        }
        Relationships: []
      }
      indicadores_evolucao: {
        Row: {
          created_at: string
          id: string
          indicador_id: string
          mes: string
          valor: number
        }
        Insert: {
          created_at?: string
          id?: string
          indicador_id: string
          mes: string
          valor: number
        }
        Update: {
          created_at?: string
          id?: string
          indicador_id?: string
          mes?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "indicadores_evolucao_indicador_id_fkey"
            columns: ["indicador_id"]
            isOneToOne: false
            referencedRelation: "indicadores"
            referencedColumns: ["id"]
          },
        ]
      }
      itens_premio: {
        Row: {
          alinea: string | null
          art_requisito: string
          artigo_inciso: string
          created_at: string
          eixo: string
          evidencia_link: string | null
          evidencia_nome: string | null
          evidencia_url: string | null
          evidencia_validada: boolean
          evidencia_validada_em: string | null
          id: string
          numero: number
          observacoes: string | null
          requisito: string
          setor_responsavel: string
          status: string
          updated_at: string
          valor_premio: number | null
        }
        Insert: {
          alinea?: string | null
          art_requisito: string
          artigo_inciso: string
          created_at?: string
          eixo: string
          evidencia_link?: string | null
          evidencia_nome?: string | null
          evidencia_url?: string | null
          evidencia_validada?: boolean
          evidencia_validada_em?: string | null
          id?: string
          numero: number
          observacoes?: string | null
          requisito: string
          setor_responsavel: string
          status?: string
          updated_at?: string
          valor_premio?: number | null
        }
        Update: {
          alinea?: string | null
          art_requisito?: string
          artigo_inciso?: string
          created_at?: string
          eixo?: string
          evidencia_link?: string | null
          evidencia_nome?: string | null
          evidencia_url?: string | null
          evidencia_validada?: boolean
          evidencia_validada_em?: string | null
          id?: string
          numero?: number
          observacoes?: string | null
          requisito?: string
          setor_responsavel?: string
          status?: string
          updated_at?: string
          valor_premio?: number | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          action_url: string | null
          created_at: string | null
          id: string
          message: string
          read: boolean | null
          related_acao_id: string | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          action_url?: string | null
          created_at?: string | null
          id?: string
          message: string
          read?: boolean | null
          related_acao_id?: string | null
          title: string
          type?: string
          user_id: string
        }
        Update: {
          action_url?: string | null
          created_at?: string | null
          id?: string
          message?: string
          read?: boolean | null
          related_acao_id?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_related_acao_id_fkey"
            columns: ["related_acao_id"]
            isOneToOne: false
            referencedRelation: "acoes"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          id: string
          nome: string
          notification_preferences: Json | null
          unidade: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          nome: string
          notification_preferences?: Json | null
          unidade?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          nome?: string
          notification_preferences?: Json | null
          unidade?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      system_settings: {
        Row: {
          id: string
          key: string
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          id?: string
          key: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Update: {
          id?: string
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          can_manage_users: boolean | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          can_manage_users?: boolean | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          can_manage_users?: boolean | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      check_is_super_admin: { Args: never; Returns: boolean }
      current_user_unidade: { Args: never; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_email_allowed: { Args: { _email: string }; Returns: boolean }
      is_super_admin: { Args: { _user_id: string }; Returns: boolean }
    }
    Enums: {
      app_role: "administrador" | "avaliador"
      eixo_cnj: "governanca" | "produtividade" | "transparencia" | "tecnologia"
      status_acao: "planejada" | "em_execucao" | "concluida" | "atrasada"
      status_evidencia: "validada" | "pendente"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["administrador", "avaliador"],
      eixo_cnj: ["governanca", "produtividade", "transparencia", "tecnologia"],
      status_acao: ["planejada", "em_execucao", "concluida", "atrasada"],
      status_evidencia: ["validada", "pendente"],
    },
  },
} as const
