
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "campuses": {
                  Row: {
                    "address": string,"created_at": string,"email_domains": (string)[],"id": string,"lat": number,"lng": number,"name": string,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address": string,"created_at"?: string,"email_domains"?: (string)[],"id"?: string,"lat": number,"lng": number,"name": string,"slug": string
                  }
                  Update: {
                    "address"?: string,"created_at"?: string,"email_domains"?: (string)[],"id"?: string,"lat"?: number,"lng"?: number,"name"?: string,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"group_order_items": {
                  Row: {
                    "catalog_item_id": string,"created_at": string,"id": string,"image_url": string | null,"name": string,"order_id": string,"qty": number,"unit_price_paise": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "catalog_item_id": string,"created_at"?: string,"id"?: string,"image_url"?: string | null,"name": string,"order_id": string,"qty": number,"unit_price_paise": number,"user_id": string
                  }
                  Update: {
                    "catalog_item_id"?: string,"created_at"?: string,"id"?: string,"image_url"?: string | null,"name"?: string,"order_id"?: string,"qty"?: number,"unit_price_paise"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "group_order_items_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "group_orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "group_order_items_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"group_order_members": {
                  Row: {
                    "joined_at": string,"order_id": string,"paid_at": string | null,"payment_ref": string | null,"share_paise": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "joined_at"?: string,"order_id": string,"paid_at"?: string | null,"payment_ref"?: string | null,"share_paise"?: number,"user_id": string
                  }
                  Update: {
                    "joined_at"?: string,"order_id"?: string,"paid_at"?: string | null,"payment_ref"?: string | null,"share_paise"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "group_order_members_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "group_orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "group_order_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"group_orders": {
                  Row: {
                    "campus_id": string,"closes_at": string,"created_at": string,"delivery_fee_paise": number,"delivery_location": string,"host_id": string,"id": string,"locked_at": string | null,"placed_at": string | null,"status": string,"store_id": string,"store_name": string,"swiggy_address_id": string | null,"swiggy_order_id": string | null,"vertical": string
                  }
                  ComputedFields: never
                  Insert: {
                    "campus_id": string,"closes_at": string,"created_at"?: string,"delivery_fee_paise"?: number,"delivery_location": string,"host_id": string,"id"?: string,"locked_at"?: string | null,"placed_at"?: string | null,"status"?: string,"store_id": string,"store_name": string,"swiggy_address_id"?: string | null,"swiggy_order_id"?: string | null,"vertical": string
                  }
                  Update: {
                    "campus_id"?: string,"closes_at"?: string,"created_at"?: string,"delivery_fee_paise"?: number,"delivery_location"?: string,"host_id"?: string,"id"?: string,"locked_at"?: string | null,"placed_at"?: string | null,"status"?: string,"store_id"?: string,"store_name"?: string,"swiggy_address_id"?: string | null,"swiggy_order_id"?: string | null,"vertical"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "group_orders_campus_id_fkey"
      columns: ["campus_id"]
isOneToOne: false
      referencedRelation: "campuses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "group_orders_host_id_fkey"
      columns: ["host_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"menu_scans": {
                  Row: {
                    "created_at": string,"id": string,"image_sha256": string,"mess_score": number | null,"parsed_json": NonNullable<Json>,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"image_sha256": string,"mess_score"?: number | null,"parsed_json": NonNullable<Json>,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"image_sha256"?: string,"mess_score"?: number | null,"parsed_json"?: NonNullable<Json>,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "menu_scans_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "campus_id": string,"college_email": string,"created_at": string,"display_name": string,"id": string,"role": string,"verified_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "campus_id": string,"college_email": string,"created_at"?: string,"display_name": string,"id": string,"role"?: string,"verified_at"?: string | null
                  }
                  Update: {
                    "campus_id"?: string,"college_email"?: string,"created_at"?: string,"display_name"?: string,"id"?: string,"role"?: string,"verified_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_campus_id_fkey"
      columns: ["campus_id"]
isOneToOne: false
      referencedRelation: "campuses"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "current_campus_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"feature_2_change_item_qty":
{ Args: { "p_catalog_item_id": string,"p_delta": number,"p_image_url": string,"p_name": string,"p_order_id": string,"p_unit_price_paise": number,"p_user_id": string }; Returns: number
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
