
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '17.1'
  }
  "public": {
          Tables: {
            "admin_profiles": {
                  Row: {
                    "created_at": string,"display_name": string,"role": Database["public"]['Enums']["admin_role"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name": string,"role"?: Database["public"]['Enums']["admin_role"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string,"role"?: Database["public"]['Enums']["admin_role"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"categories": {
                  Row: {
                    "created_at": string,"icon": string | null,"id": string,"is_active": boolean,"name_en": string,"name_gu": string | null,"slug": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"icon"?: string | null,"id"?: string,"is_active"?: boolean,"name_en": string,"name_gu"?: string | null,"slug": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"icon"?: string | null,"id"?: string,"is_active"?: boolean,"name_en"?: string,"name_gu"?: string | null,"slug"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"enquiries": {
                  Row: {
                    "consent": boolean,"consent_at": string,"created_at": string,"customer_name": string,"id": string,"locale": string,"message": string | null,"mobile": string,"owner_note": string | null,"ref": number,"status": Database["public"]['Enums']["enquiry_status"],"type": Database["public"]['Enums']["enquiry_type"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "consent": boolean,"consent_at"?: string,"created_at"?: string,"customer_name": string,"id"?: string,"locale"?: string,"message"?: string | null,"mobile": string,"owner_note"?: string | null,"ref"?: never,"status"?: Database["public"]['Enums']["enquiry_status"],"type": Database["public"]['Enums']["enquiry_type"],"updated_at"?: string
                  }
                  Update: {
                    "consent"?: boolean,"consent_at"?: string,"created_at"?: string,"customer_name"?: string,"id"?: string,"locale"?: string,"message"?: string | null,"mobile"?: string,"owner_note"?: string | null,"ref"?: never,"status"?: Database["public"]['Enums']["enquiry_status"],"type"?: Database["public"]['Enums']["enquiry_type"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"enquiry_items": {
                  Row: {
                    "created_at": string,"enquiry_id": string,"id": string,"price_snapshot": number | null,"product_id": string | null,"product_name_snapshot": string,"qty": number,"updated_at": string,"variant_id": string | null,"variant_label_snapshot": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"enquiry_id": string,"id"?: string,"price_snapshot"?: number | null,"product_id"?: string | null,"product_name_snapshot": string,"qty"?: number,"updated_at"?: string,"variant_id"?: string | null,"variant_label_snapshot"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"enquiry_id"?: string,"id"?: string,"price_snapshot"?: number | null,"product_id"?: string | null,"product_name_snapshot"?: string,"qty"?: number,"updated_at"?: string,"variant_id"?: string | null,"variant_label_snapshot"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "enquiry_items_enquiry_id_fkey"
      columns: ["enquiry_id"]
isOneToOne: false
      referencedRelation: "enquiries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enquiry_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enquiry_items_variant_id_fkey"
      columns: ["variant_id"]
isOneToOne: false
      referencedRelation: "product_variants"
      referencedColumns: ["id"]
    }
                  ]
                },"offers": {
                  Row: {
                    "created_at": string,"end_date": string,"id": string,"image_path": string | null,"is_active": boolean,"link_id": string | null,"link_type": Database["public"]['Enums']["offer_link_type"],"sort_order": number,"start_date": string,"title_en": string,"title_gu": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"end_date": string,"id"?: string,"image_path"?: string | null,"is_active"?: boolean,"link_id"?: string | null,"link_type"?: Database["public"]['Enums']["offer_link_type"],"sort_order"?: number,"start_date": string,"title_en": string,"title_gu"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"end_date"?: string,"id"?: string,"image_path"?: string | null,"is_active"?: boolean,"link_id"?: string | null,"link_type"?: Database["public"]['Enums']["offer_link_type"],"sort_order"?: number,"start_date"?: string,"title_en"?: string,"title_gu"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"payment_reminders": {
                  Row: {
                    "amount": number,"created_at": string,"due_date": string,"id": string,"note": string | null,"paid_at": string | null,"status": Database["public"]['Enums']["reminder_status"],"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"due_date": string,"id"?: string,"note"?: string | null,"paid_at"?: string | null,"status"?: Database["public"]['Enums']["reminder_status"],"title": string,"updated_at"?: string
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"due_date"?: string,"id"?: string,"note"?: string | null,"paid_at"?: string | null,"status"?: Database["public"]['Enums']["reminder_status"],"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"product_images": {
                  Row: {
                    "created_at": string,"id": string,"product_id": string,"sort_order": number,"storage_path": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"product_id": string,"sort_order"?: number,"storage_path": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"product_id"?: string,"sort_order"?: number,"storage_path"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_images_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_variants": {
                  Row: {
                    "created_at": string,"id": string,"in_stock": boolean,"label": string,"price": number,"price_updated_at": string,"product_id": string,"quantity": number,"sort_order": number,"unit": Database["public"]['Enums']["unit_type"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"in_stock"?: boolean,"label": string,"price": number,"price_updated_at"?: string,"product_id": string,"quantity": number,"sort_order"?: number,"unit": Database["public"]['Enums']["unit_type"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"in_stock"?: boolean,"label"?: string,"price"?: number,"price_updated_at"?: string,"product_id"?: string,"quantity"?: number,"sort_order"?: number,"unit"?: Database["public"]['Enums']["unit_type"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_variants_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"products": {
                  Row: {
                    "brand": string | null,"category_id": string,"created_at": string,"description_en": string | null,"description_gu": string | null,"id": string,"is_active": boolean,"is_featured": boolean,"name_en": string,"name_gu": string | null,"slug": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brand"?: string | null,"category_id": string,"created_at"?: string,"description_en"?: string | null,"description_gu"?: string | null,"id"?: string,"is_active"?: boolean,"is_featured"?: boolean,"name_en": string,"name_gu"?: string | null,"slug": string,"updated_at"?: string
                  }
                  Update: {
                    "brand"?: string | null,"category_id"?: string,"created_at"?: string,"description_en"?: string | null,"description_gu"?: string | null,"id"?: string,"is_active"?: boolean,"is_featured"?: boolean,"name_en"?: string,"name_gu"?: string | null,"slug"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "products_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                },"rate_limit_events": {
                  Row: {
                    "created_at": string,"id": number,"key": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"key": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"key"?: string
                  }
                  Relationships: [
                    
                  ]
                },"shop_settings": {
                  Row: {
                    "about_en": string | null,"about_gu": string | null,"address_en": string,"address_gu": string | null,"created_at": string,"email": string | null,"fssai_number": string | null,"gstin": string | null,"id": string,"logo_path": string | null,"map_embed_url": string | null,"map_lat": number | null,"map_lng": number | null,"notification_email": string | null,"phone": string,"shop_name_en": string,"shop_name_gu": string | null,"singleton": boolean,"updated_at": string,"whatsapp_number": string,"working_hours": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "about_en"?: string | null,"about_gu"?: string | null,"address_en"?: string,"address_gu"?: string | null,"created_at"?: string,"email"?: string | null,"fssai_number"?: string | null,"gstin"?: string | null,"id"?: string,"logo_path"?: string | null,"map_embed_url"?: string | null,"map_lat"?: number | null,"map_lng"?: number | null,"notification_email"?: string | null,"phone"?: string,"shop_name_en": string,"shop_name_gu"?: string | null,"singleton"?: boolean,"updated_at"?: string,"whatsapp_number"?: string,"working_hours"?: NonNullable<Json>
                  }
                  Update: {
                    "about_en"?: string | null,"about_gu"?: string | null,"address_en"?: string,"address_gu"?: string | null,"created_at"?: string,"email"?: string | null,"fssai_number"?: string | null,"gstin"?: string | null,"id"?: string,"logo_path"?: string | null,"map_embed_url"?: string | null,"map_lat"?: number | null,"map_lng"?: number | null,"notification_email"?: string | null,"phone"?: string,"shop_name_en"?: string,"shop_name_gu"?: string | null,"singleton"?: boolean,"updated_at"?: string,"whatsapp_number"?: string,"working_hours"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "admin_save_product":
{ Args: { "p_product": Json,"p_variants": Json }; Returns: string
                           },
"create_enquiry":
{ Args: { "p_enquiry": Json,"p_items"?: Json }; Returns: {
              "id": string,"ref": number
            }[]
                           }
          }
          Enums: {
            "admin_role": "owner"|"staff","enquiry_status": "new"|"contacted"|"closed","enquiry_type": "single"|"list","offer_link_type": "none"|"product"|"category","reminder_status": "pending"|"paid","unit_type": "g"|"kg"|"ml"|"l"|"piece"|"pack"|"bag"|"tin"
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
  "public": {
          Enums: {
            "admin_role": ["owner", "staff"],"enquiry_status": ["new", "contacted", "closed"],"enquiry_type": ["single", "list"],"offer_link_type": ["none", "product", "category"],"reminder_status": ["pending", "paid"],"unit_type": ["g", "kg", "ml", "l", "piece", "pack", "bag", "tin"]
          }
        }
} as const
