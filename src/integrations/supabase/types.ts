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
      cards: {
        Row: {
          card_id: string
          created_at: string
          id: string
          is_activated: boolean
          link_type: Database["public"]["Enums"]["link_type"] | null
          order_id: string | null
          owner_email: string | null
          status: string
          target_url: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          card_id: string
          created_at?: string
          id?: string
          is_activated?: boolean
          link_type?: Database["public"]["Enums"]["link_type"] | null
          order_id?: string | null
          owner_email?: string | null
          status?: string
          target_url?: string | null
          user_id?: string | null
        }
        Update: {
          card_id?: string
          created_at?: string
          id?: string
          is_activated?: boolean
          link_type?: Database["public"]["Enums"]["link_type"] | null
          order_id?: string | null
          owner_email?: string | null
          status?: string
          target_url?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cards_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          amount: number | null
          assigned_card_ids: string[] | null
          city: string | null
          courier_name: string | null
          created_at: string
          customer_email: string | null
          customer_name: string
          delivered_at: string | null
          id: string
          payment_method: string
          payment_reference: string | null
          payment_reviewed_at: string | null
          payment_status: string
          payment_submitted_at: string | null
          phone: string | null
          phone_normalized: string | null
          pincode: string | null
          product: string
          quantity: number
          shipping_address: string | null
          shipping_date: string | null
          state: string | null
          tracking_link: string | null
          tracking_number: string | null
          utr_number: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          assigned_card_ids?: string[] | null
          city?: string | null
          courier_name?: string | null
          created_at?: string
          customer_email?: string | null
          customer_name: string
          delivered_at?: string | null
          id?: string
          payment_method?: string
          payment_reference?: string | null
          payment_reviewed_at?: string | null
          payment_status?: string
          payment_submitted_at?: string | null
          phone?: string | null
          phone_normalized?: string | null
          pincode?: string | null
          product: string
          quantity?: number
          shipping_address?: string | null
          shipping_date?: string | null
          state?: string | null
          tracking_link?: string | null
          tracking_number?: string | null
          utr_number?: string | null
        }
        Update: {
          amount?: number | null
          assigned_card_ids?: string[] | null
          city?: string | null
          courier_name?: string | null
          created_at?: string
          customer_email?: string | null
          customer_name?: string
          delivered_at?: string | null
          id?: string
          payment_method?: string
          payment_reference?: string | null
          payment_reviewed_at?: string | null
          payment_status?: string
          payment_submitted_at?: string | null
          phone?: string | null
          phone_normalized?: string | null
          pincode?: string | null
          product?: string
          quantity?: number
          shipping_address?: string | null
          shipping_date?: string | null
          state?: string | null
          tracking_link?: string | null
          tracking_number?: string | null
          utr_number?: string | null
        }
        Relationships: []
      }
      products: {
        Row: {
          created_at: string
          description: string
          glyph: string
          id: string
          image_url: string | null
          is_active: boolean
          mrp: number | null
          name: string
          price: number
          sort_order: number
          tag: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          glyph?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          mrp?: number | null
          name: string
          price: number
          sort_order?: number
          tag?: string
        }
        Update: {
          created_at?: string
          description?: string
          glyph?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          mrp?: number | null
          name?: string
          price?: number
          sort_order?: number
          tag?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      activate_owned_card: {
        Args: {
          p_card_id: string
          p_email: string
          p_link_type: Database["public"]["Enums"]["link_type"]
          p_target_url: string
          p_user_id: string
        }
        Returns: boolean
      }
      admin_assign_cards: {
        Args: { p_card_ids: string[]; p_order_id: string }
        Returns: string[]
      }
      admin_delete_card: { Args: { p_card_id: string }; Returns: undefined }
      admin_delete_order: { Args: { p_order_id: string }; Returns: undefined }
      admin_unassign_card: {
        Args: { p_card_id: string; p_order_id: string }
        Returns: string[]
      }
      claim_email_cards: {
        Args: { p_email: string; p_user_id: string }
        Returns: undefined
      }
      review_order_payment: {
        Args: { p_decision: string; p_order_id: string }
        Returns: string[]
      }
    }
    Enums: {
      link_type: "Google Review" | "WhatsApp" | "UPI" | "Instagram" | "Custom"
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
      link_type: ["Google Review", "WhatsApp", "UPI", "Instagram", "Custom"],
    },
  },
} as const
