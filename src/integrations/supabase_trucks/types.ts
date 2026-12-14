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
  trucks: {
    Tables: {
      branches: {
        Row: {
          address: string | null
          city: string
          created_at: string
          email: string | null
          id: string
          is_headquarters: boolean | null
          name: string
          phone: string | null
          region: string
          state: string
          updated_at: string
          whatsapp: string | null
        }
        Insert: {
          address?: string | null
          city: string
          created_at?: string
          email?: string | null
          id?: string
          is_headquarters?: boolean | null
          name: string
          phone?: string | null
          region: string
          state: string
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          address?: string | null
          city?: string
          created_at?: string
          email?: string | null
          id?: string
          is_headquarters?: boolean | null
          name?: string
          phone?: string | null
          region?: string
          state?: string
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          chat_id: string
          content: string
          created_at: string
          id: string
          role: string
        }
        Insert: {
          chat_id: string
          content: string
          created_at?: string
          id?: string
          role: string
        }
        Update: {
          chat_id?: string
          content?: string
          created_at?: string
          id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chats"
            referencedColumns: ["id"]
          },
        ]
      }
      chats: {
        Row: {
          created_at: string
          id: string
          title: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          title?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          title?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      favorites: {
        Row: {
          created_at: string
          equipment_id: string | null
          generic_vehicle_id: string | null
          id: string
          listing_type: string
          user_id: string
          vehicle_id: string | null
        }
        Insert: {
          created_at?: string
          equipment_id?: string | null
          generic_vehicle_id?: string | null
          id?: string
          listing_type?: string
          user_id: string
          vehicle_id?: string | null
        }
        Update: {
          created_at?: string
          equipment_id?: string | null
          generic_vehicle_id?: string | null
          id?: string
          listing_type?: string
          user_id?: string
          vehicle_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "favorites_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          branch_id: string | null
          created_at: string
          equipment_id: string | null
          email: string | null
          generic_vehicle_id: string | null
          id: string
          listing_type: string
          message: string | null
          name: string
          phone: string
          source: string | null
          status: string | null
          updated_at: string
          user_id: string | null
          vehicle_id: string | null
        }
        Insert: {
          branch_id?: string | null
          created_at?: string
          equipment_id?: string | null
          email?: string | null
          generic_vehicle_id?: string | null
          id?: string
          listing_type?: string
          message?: string | null
          name: string
          phone: string
          source?: string | null
          status?: string | null
          updated_at?: string
          user_id?: string | null
          vehicle_id?: string | null
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          equipment_id?: string | null
          email?: string | null
          generic_vehicle_id?: string | null
          id?: string
          listing_type?: string
          message?: string | null
          name?: string
          phone?: string
          source?: string | null
          status?: string | null
          updated_at?: string
          user_id?: string | null
          vehicle_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          phone: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      users: {
        Row: {
          created_at: string
          email: string
          email_verified_at: string | null
          full_name: string | null
          id: string
          is_admin: boolean
          is_active: boolean
          last_login_at: string | null
          password_hash: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          email: string
          email_verified_at?: string | null
          full_name?: string | null
          id?: string
          is_admin?: boolean
          is_active?: boolean
          last_login_at?: string | null
          password_hash: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          email_verified_at?: string | null
          full_name?: string | null
          id?: string
          is_admin?: boolean
          is_active?: boolean
          last_login_at?: string | null
          password_hash?: string
          updated_at?: string
        }
        Relationships: []
      }
      password_reset_tokens: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          token_hash: string
          used_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          token_hash: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          token_hash?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_sessions: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          ip_address: unknown
          last_seen_at: string | null
          token_hash: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          ip_address?: unknown
          last_seen_at?: string | null
          token_hash: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          ip_address?: unknown
          last_seen_at?: string | null
          token_hash?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["trucks"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role?: Database["trucks"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["trucks"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      vehicle_images: {
        Row: {
          alt: string | null
          created_at: string
          display_order: number | null
          id: string
          is_primary: boolean | null
          storage_path: string | null
          url: string
          vehicle_id: string
        }
        Insert: {
          alt?: string | null
          created_at?: string
          display_order?: number | null
          id?: string
          is_primary?: boolean | null
          storage_path?: string | null
          url: string
          vehicle_id: string
        }
        Update: {
          alt?: string | null
          created_at?: string
          display_order?: number | null
          id?: string
          is_primary?: boolean | null
          storage_path?: string | null
          url?: string
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vehicle_images_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      generic_vehicle_images: {
        Row: {
          alt: string | null
          created_at: string
          display_order: number
          id: string
          is_primary: boolean
          storage_path: string | null
          url: string
          vehicle_id: string
        }
        Insert: {
          alt?: string | null
          created_at?: string
          display_order?: number
          id?: string
          is_primary?: boolean
          storage_path?: string | null
          url: string
          vehicle_id: string
        }
        Update: {
          alt?: string | null
          created_at?: string
          display_order?: number
          id?: string
          is_primary?: boolean
          storage_path?: string | null
          url?: string
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "generic_vehicle_images_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "generic_vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      equipment_images: {
        Row: {
          alt: string | null
          created_at: string
          display_order: number
          id: string
          is_primary: boolean
          storage_path: string | null
          url: string
          vehicle_id: string
        }
        Insert: {
          alt?: string | null
          created_at?: string
          display_order?: number
          id?: string
          is_primary?: boolean
          storage_path?: string | null
          url: string
          vehicle_id: string
        }
        Update: {
          alt?: string | null
          created_at?: string
          display_order?: number
          id?: string
          is_primary?: boolean
          storage_path?: string | null
          url?: string
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "equipment_images_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "equipment"
            referencedColumns: ["id"]
          },
        ]
      }
      vehicles: {
        Row: {
          axle_config: string | null
          branch_id: string | null
          brand: string
          color: string | null
          created_at: string
          description: string | null
          fipe_code: string | null
          fipe_value: number | null
          fuel: Database["trucks"]["Enums"]["fuel_type"]
          id: string
          is_featured: boolean | null
          is_semi_new: boolean | null
          is_single_owner: boolean | null
          is_special_offer: boolean | null
          mileage: number
          model: string
          power: string | null
          price: number
          slug: string
          specs: Json | null
          status: Database["trucks"]["Enums"]["vehicle_status"]
          title: string
          transmission: Database["trucks"]["Enums"]["transmission_type"]
          updated_at: string
          year_manufacture: number
          year_model: number
        }
        Insert: {
          axle_config?: string | null
          branch_id?: string | null
          brand: string
          color?: string | null
          created_at?: string
          description?: string | null
          fipe_code?: string | null
          fipe_value?: number | null
          fuel?: Database["trucks"]["Enums"]["fuel_type"]
          id?: string
          is_featured?: boolean | null
          is_semi_new?: boolean | null
          is_single_owner?: boolean | null
          is_special_offer?: boolean | null
          mileage: number
          model: string
          power?: string | null
          price: number
          slug: string
          specs?: Json | null
          status?: Database["trucks"]["Enums"]["vehicle_status"]
          title: string
          transmission?: Database["trucks"]["Enums"]["transmission_type"]
          updated_at?: string
          year_manufacture: number
          year_model: number
        }
        Update: {
          axle_config?: string | null
          branch_id?: string | null
          brand?: string
          color?: string | null
          created_at?: string
          description?: string | null
          fipe_code?: string | null
          fipe_value?: number | null
          fuel?: Database["trucks"]["Enums"]["fuel_type"]
          id?: string
          is_featured?: boolean | null
          is_semi_new?: boolean | null
          is_single_owner?: boolean | null
          is_special_offer?: boolean | null
          mileage?: number
          model?: string
          power?: string | null
          price?: number
          slug?: string
          specs?: Json | null
          status?: Database["trucks"]["Enums"]["vehicle_status"]
          title?: string
          transmission?: Database["trucks"]["Enums"]["transmission_type"]
          updated_at?: string
          year_manufacture?: number
          year_model?: number
        }
        Relationships: [
          {
            foreignKeyName: "vehicles_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      catalog_listings: {
        Row: {
          axle_config: string | null
          branch_id: string | null
          brand: string
          category: string
          color: string | null
          condition: string | null
          created_at: string
          description: string | null
          fipe_code: string | null
          fipe_value: number | null
          fuel: string
          id: string
          images: Json
          is_featured: boolean
          is_semi_new: boolean
          is_single_owner: boolean
          is_special_offer: boolean
          listing_type: string
          mileage: number
          model: string
          power: string | null
          price: number
          slug: string
          specs: Json | null
          status: string
          title: string
          transmission: string
          updated_at: string
          year_manufacture: number
          year_model: number
        }
        Relationships: []
      }
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["trucks"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      verify_local_user_bcrypt: {
        Args: { p_email: string; p_password: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
      fuel_type: "diesel" | "gas" | "electric" | "hybrid"
      transmission_type: "manual" | "automatic" | "automated"
      vehicle_status: "available" | "reserved" | "sold"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "trucks">]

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
  trucks: {
    Enums: {
      app_role: ["admin", "moderator", "user"],
      fuel_type: ["diesel", "gas", "electric", "hybrid"],
      transmission_type: ["manual", "automatic", "automated"],
      vehicle_status: ["available", "reserved", "sold"],
    },
  },
} as const
