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
      ai_credit_grants: {
        Row: {
          created_at: string
          expires_at: string | null
          granted_by: string
          id: string
          kind: string
          quantity: number
          reason: string
          revoked_at: string | null
          revoked_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          granted_by: string
          id?: string
          kind: string
          quantity: number
          reason: string
          revoked_at?: string | null
          revoked_by?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          granted_by?: string
          id?: string
          kind?: string
          quantity?: number
          reason?: string
          revoked_at?: string | null
          revoked_by?: string | null
          user_id?: string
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
      commercial_coupon_eligibility: {
        Row: {
          billing_interval: string
          coupon_id: string
          plan_id: string
        }
        ComputedFields: never
        Insert: {
          billing_interval: string
          coupon_id: string
          plan_id: string
        }
        Update: {
          billing_interval?: string
          coupon_id?: string
          plan_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "commercial_coupon_eligibility_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "commercial_coupons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commercial_coupon_eligibility_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "commercial_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      commercial_coupon_redemptions: {
        Row: {
          checkout_reference: string
          coupon_id: string
          created_at: string
          discount_amount_cents: number
          final_amount_cents: number
          id: string
          original_amount_cents: number
          status: string
          subscription_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          checkout_reference: string
          coupon_id: string
          created_at?: string
          discount_amount_cents: number
          final_amount_cents: number
          id?: string
          original_amount_cents: number
          status?: string
          subscription_id: string
          updated_at?: string
        }
        Update: {
          checkout_reference?: string
          coupon_id?: string
          created_at?: string
          discount_amount_cents?: number
          final_amount_cents?: number
          id?: string
          original_amount_cents?: number
          status?: string
          subscription_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "commercial_coupon_redemptions_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "commercial_coupons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commercial_coupon_redemptions_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "commercial_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      commercial_coupons: {
        Row: {
          code: string
          created_at: string
          discount_kind: string
          discount_value: number
          enabled: boolean
          expires_at: string
          id: string
          max_uses: number
          starts_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          discount_kind: string
          discount_value: number
          enabled?: boolean
          expires_at: string
          id?: string
          max_uses: number
          starts_at?: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          discount_kind?: string
          discount_value?: number
          enabled?: boolean
          expires_at?: string
          id?: string
          max_uses?: number
          starts_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      commercial_payment_webhook_events: {
        Row: {
          error_code: string | null
          event_type: string
          id: string
          occurred_at: string | null
          payment_id: string | null
          processed_at: string | null
          processing_status: string
          provider: string
          provider_event_id: string
          received_at: string
          signature_verified: boolean
        }
        ComputedFields: never
        Insert: {
          error_code?: string | null
          event_type: string
          id?: string
          occurred_at?: string | null
          payment_id?: string | null
          processed_at?: string | null
          processing_status?: string
          provider: string
          provider_event_id: string
          received_at?: string
          signature_verified?: boolean
        }
        Update: {
          error_code?: string | null
          event_type?: string
          id?: string
          occurred_at?: string | null
          payment_id?: string | null
          processed_at?: string | null
          processing_status?: string
          provider?: string
          provider_event_id?: string
          received_at?: string
          signature_verified?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "commercial_payment_webhook_events_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "commercial_payments"
            referencedColumns: ["id"]
          },
        ]
      }
      commercial_payments: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string
          id: string
          paid_at: string | null
          provider: string
          provider_payment_id: string
          provider_updated_at: string | null
          refunded_amount_cents: number
          status: string
          subscription_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          currency?: string
          id?: string
          paid_at?: string | null
          provider: string
          provider_payment_id: string
          provider_updated_at?: string | null
          refunded_amount_cents?: number
          status?: string
          subscription_id: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string
          id?: string
          paid_at?: string | null
          provider?: string
          provider_payment_id?: string
          provider_updated_at?: string | null
          refunded_amount_cents?: number
          status?: string
          subscription_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "commercial_payments_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "commercial_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      commercial_plan_prices: {
        Row: {
          amount_cents: number
          billing_interval: string
          created_at: string
          currency: string
          enabled: boolean
          id: string
          plan_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          billing_interval: string
          created_at?: string
          currency?: string
          enabled?: boolean
          id?: string
          plan_id: string
          version?: number
        }
        Update: {
          amount_cents?: number
          billing_interval?: string
          created_at?: string
          currency?: string
          enabled?: boolean
          id?: string
          plan_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "commercial_plan_prices_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "commercial_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      commercial_plans: {
        Row: {
          ai_plan_id: string | null
          benefits: NonNullable<Json>
          created_at: string
          enabled: boolean
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_plan_id?: string | null
          benefits?: NonNullable<Json>
          created_at?: string
          enabled?: boolean
          id: string
          name: string
          updated_at?: string
        }
        Update: {
          ai_plan_id?: string | null
          benefits?: NonNullable<Json>
          created_at?: string
          enabled?: boolean
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "commercial_plans_ai_plan_id_fkey"
            columns: ["ai_plan_id"]
            isOneToOne: false
            referencedRelation: "ai_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      commercial_subscription_events: {
        Row: {
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          event_type: string
          id: string
          subscription_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event_type: string
          id?: string
          subscription_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event_type?: string
          id?: string
          subscription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "commercial_subscription_events_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "commercial_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      commercial_subscriptions: {
        Row: {
          billing_interval: string
          cancel_at_period_end: boolean
          contracted_amount_cents: number
          created_at: string
          currency: string
          id: string
          period_end: string | null
          period_start: string | null
          plan_id: string
          price_id: string
          provider: string | null
          provider_subscription_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          billing_interval: string
          cancel_at_period_end?: boolean
          contracted_amount_cents: number
          created_at?: string
          currency?: string
          id?: string
          period_end?: string | null
          period_start?: string | null
          plan_id: string
          price_id: string
          provider?: string | null
          provider_subscription_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          billing_interval?: string
          cancel_at_period_end?: boolean
          contracted_amount_cents?: number
          created_at?: string
          currency?: string
          id?: string
          period_end?: string | null
          period_start?: string | null
          plan_id?: string
          price_id?: string
          provider?: string | null
          provider_subscription_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "commercial_subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "commercial_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commercial_subscriptions_price_id_plan_id_billing_interval_fkey"
            columns: [
              "price_id",
              "plan_id",
              "billing_interval",
              "currency",
              "contracted_amount_cents",
            ]
            isOneToOne: false
            referencedRelation: "commercial_plan_prices"
            referencedColumns: [
              "id",
              "plan_id",
              "billing_interval",
              "currency",
              "amount_cents",
            ]
          },
        ]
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
      user_ai_tool_permissions: {
        Row: {
          created_at: string
          enabled: boolean
          operation: string
          reason: string
          updated_at: string
          updated_by: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          operation: string
          reason: string
          updated_at?: string
          updated_by: string
          user_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          operation?: string
          reason?: string
          updated_at?: string
          updated_by?: string
          user_id?: string
        }
        Relationships: []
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
