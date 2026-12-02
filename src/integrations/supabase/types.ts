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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      ai_admin_audit: {
        Row: {
          action: string
          admin_id: string
          created_at: string
          details: NonNullable<Json>
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
        }
        Update: {
          action?: string
          admin_id?: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
        }
        Relationships: []
      }
      ai_models: {
        Row: {
          enabled: boolean
          kind: string
          model: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          kind: string
          model: string
          updated_at?: string
        }
        Update: {
          enabled?: boolean
          kind?: string
          model?: string
          updated_at?: string
        }
        Relationships: []
      }
      ai_operations: {
        Row: {
          actual_credits: number | null
          asset_path: string | null
          completed_at: string | null
          created_at: string
          estimated_credits: number
          id: string
          kind: string
          model: string
          operation: string
          period: string
          provider_id: string | null
          request_id: string
          status: string
          usage: Json | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actual_credits?: number | null
          asset_path?: string | null
          completed_at?: string | null
          created_at?: string
          estimated_credits: number
          id?: string
          kind: string
          model: string
          operation: string
          period: string
          provider_id?: string | null
          request_id: string
          status?: string
          usage?: Json | null
          user_id: string
        }
        Update: {
          actual_credits?: number | null
          asset_path?: string | null
          completed_at?: string | null
          created_at?: string
          estimated_credits?: number
          id?: string
          kind?: string
          model?: string
          operation?: string
          period?: string
          provider_id?: string | null
          request_id?: string
          status?: string
          usage?: Json | null
          user_id?: string
        }
        Relationships: []
      }
      ai_plans: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          image_limit: number
          name: string
          text_limit: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          id: string
          image_limit?: number
          name: string
          text_limit?: number
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          image_limit?: number
          name?: string
          text_limit?: number
        }
        Relationships: []
      }
      ai_settings: {
        Row: {
          estimated_image_credits: number
          estimated_text_credits: number
          generation_enabled: boolean
          id: boolean
          monthly_budget_credits: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          estimated_image_credits?: number
          estimated_text_credits?: number
          generation_enabled?: boolean
          id?: boolean
          monthly_budget_credits?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          estimated_image_credits?: number
          estimated_text_credits?: number
          generation_enabled?: boolean
          id?: boolean
          monthly_budget_credits?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      user_ai_plans: {
        Row: {
          ends_at: string
          plan_id: string
          starts_at: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ends_at: string
          plan_id: string
          starts_at?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          ends_at?: string
          plan_id?: string
          starts_at?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_ai_plans_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "ai_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      user_collections: {
        Row: {
          collection: string
          created_at: string
          data: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          collection: string
          created_at?: string
          data: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          collection?: string
          created_at?: string
          data?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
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
      ai_reserve: {
        Args: {
          _kind: string
          _operation: string
          _request: string
          _user: string
        }
        Returns: {
          model: string
          reason: string
          reservation_id: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "user"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      app_role: ["admin", "user"],
    },
  },
} as const
