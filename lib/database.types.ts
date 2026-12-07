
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
            "client_packages": {
                  Row: {
                    "client_id": string,"created_at": string,"end_date": string | null,"id": string,"is_sample": boolean,"monthly_price": number | null,"notes": string | null,"package_id": string,"start_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client_id": string,"created_at"?: string,"end_date"?: string | null,"id"?: string,"is_sample"?: boolean,"monthly_price"?: number | null,"notes"?: string | null,"package_id": string,"start_date"?: string
                  }
                  Update: {
                    "client_id"?: string,"created_at"?: string,"end_date"?: string | null,"id"?: string,"is_sample"?: boolean,"monthly_price"?: number | null,"notes"?: string | null,"package_id"?: string,"start_date"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "client_packages_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "client_packages_package_id_fkey"
      columns: ["package_id"]
isOneToOne: false
      referencedRelation: "packages"
      referencedColumns: ["id"]
    }
                  ]
                },"clients": {
                  Row: {
                    "address": string | null,"business_name": string,"city": string | null,"contact_person": string | null,"created_at": string,"email": string | null,"gst_number": string | null,"id": string,"is_active": boolean,"is_sample": boolean,"missed_shoots": string,"notes": string | null,"phone": string | null,"state": string | null,"whatsapp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"business_name": string,"city"?: string | null,"contact_person"?: string | null,"created_at"?: string,"email"?: string | null,"gst_number"?: string | null,"id"?: string,"is_active"?: boolean,"is_sample"?: boolean,"missed_shoots"?: string,"notes"?: string | null,"phone"?: string | null,"state"?: string | null,"whatsapp"?: string | null
                  }
                  Update: {
                    "address"?: string | null,"business_name"?: string,"city"?: string | null,"contact_person"?: string | null,"created_at"?: string,"email"?: string | null,"gst_number"?: string | null,"id"?: string,"is_active"?: boolean,"is_sample"?: boolean,"missed_shoots"?: string,"notes"?: string | null,"phone"?: string | null,"state"?: string | null,"whatsapp"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"equipment": {
                  Row: {
                    "category": string | null,"created_at": string,"id": string,"is_active": boolean,"is_sample": boolean,"name": string,"notes": string | null,"serial_no": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "category"?: string | null,"created_at"?: string,"id"?: string,"is_active"?: boolean,"is_sample"?: boolean,"name": string,"notes"?: string | null,"serial_no"?: string | null
                  }
                  Update: {
                    "category"?: string | null,"created_at"?: string,"id"?: string,"is_active"?: boolean,"is_sample"?: boolean,"name"?: string,"notes"?: string | null,"serial_no"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"notifications": {
                  Row: {
                    "created_at": string,"id": number,"is_read": boolean,"link": string | null,"message": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"is_read"?: boolean,"link"?: string | null,"message": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"is_read"?: boolean,"link"?: string | null,"message"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"packages": {
                  Row: {
                    "created_at": string,"deliverables": string | null,"id": string,"is_active": boolean,"is_sample": boolean,"name": string,"price": number,"revisions": number,"shoots_per_month": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deliverables"?: string | null,"id"?: string,"is_active"?: boolean,"is_sample"?: boolean,"name": string,"price"?: number,"revisions"?: number,"shoots_per_month"?: number
                  }
                  Update: {
                    "created_at"?: string,"deliverables"?: string | null,"id"?: string,"is_active"?: boolean,"is_sample"?: boolean,"name"?: string,"price"?: number,"revisions"?: number,"shoots_per_month"?: number
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"email": string,"full_name": string,"id": string,"is_active": boolean,"is_sample": boolean,"phone": string | null,"role": Database["public"]['Enums']["app_role"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email"?: string,"full_name"?: string,"id": string,"is_active"?: boolean,"is_sample"?: boolean,"phone"?: string | null,"role"?: Database["public"]['Enums']["app_role"]
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"full_name"?: string,"id"?: string,"is_active"?: boolean,"is_sample"?: boolean,"phone"?: string | null,"role"?: Database["public"]['Enums']["app_role"]
                  }
                  Relationships: [
                    
                  ]
                },"shoot_equipment": {
                  Row: {
                    "equipment_id": string,"shoot_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "equipment_id": string,"shoot_id": string
                  }
                  Update: {
                    "equipment_id"?: string,"shoot_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shoot_equipment_equipment_id_fkey"
      columns: ["equipment_id"]
isOneToOne: false
      referencedRelation: "equipment"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shoot_equipment_shoot_id_fkey"
      columns: ["shoot_id"]
isOneToOne: false
      referencedRelation: "my_shoots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shoot_equipment_shoot_id_fkey"
      columns: ["shoot_id"]
isOneToOne: false
      referencedRelation: "shoots"
      referencedColumns: ["id"]
    }
                  ]
                },"shoot_expenses": {
                  Row: {
                    "added_by": string,"amount": number,"approved": boolean | null,"bill_photo_path": string | null,"created_at": string,"description": string,"id": string,"is_sample": boolean,"shoot_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_by": string,"amount": number,"approved"?: boolean | null,"bill_photo_path"?: string | null,"created_at"?: string,"description": string,"id"?: string,"is_sample"?: boolean,"shoot_id": string
                  }
                  Update: {
                    "added_by"?: string,"amount"?: number,"approved"?: boolean | null,"bill_photo_path"?: string | null,"created_at"?: string,"description"?: string,"id"?: string,"is_sample"?: boolean,"shoot_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shoot_expenses_added_by_fkey"
      columns: ["added_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shoot_expenses_shoot_id_fkey"
      columns: ["shoot_id"]
isOneToOne: false
      referencedRelation: "my_shoots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shoot_expenses_shoot_id_fkey"
      columns: ["shoot_id"]
isOneToOne: false
      referencedRelation: "shoots"
      referencedColumns: ["id"]
    }
                  ]
                },"shoot_reports": {
                  Row: {
                    "actual_end": string,"actual_start": string,"cash_collected": number,"content_ideas": string | null,"footage_link": string,"id": string,"is_sample": boolean,"issues": string | null,"marked_at": string,"marked_by": string,"shoot_id": string,"superseded_at": string | null,"what_was_shot": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actual_end": string,"actual_start": string,"cash_collected"?: number,"content_ideas"?: string | null,"footage_link": string,"id"?: string,"is_sample"?: boolean,"issues"?: string | null,"marked_at"?: string,"marked_by": string,"shoot_id": string,"superseded_at"?: string | null,"what_was_shot": string
                  }
                  Update: {
                    "actual_end"?: string,"actual_start"?: string,"cash_collected"?: number,"content_ideas"?: string | null,"footage_link"?: string,"id"?: string,"is_sample"?: boolean,"issues"?: string | null,"marked_at"?: string,"marked_by"?: string,"shoot_id"?: string,"superseded_at"?: string | null,"what_was_shot"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shoot_reports_marked_by_fkey"
      columns: ["marked_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shoot_reports_shoot_id_fkey"
      columns: ["shoot_id"]
isOneToOne: false
      referencedRelation: "my_shoots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shoot_reports_shoot_id_fkey"
      columns: ["shoot_id"]
isOneToOne: false
      referencedRelation: "shoots"
      referencedColumns: ["id"]
    }
                  ]
                },"shoot_staff": {
                  Row: {
                    "shoot_id": string,"staff_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "shoot_id": string,"staff_id": string
                  }
                  Update: {
                    "shoot_id"?: string,"staff_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shoot_staff_shoot_id_fkey"
      columns: ["shoot_id"]
isOneToOne: false
      referencedRelation: "my_shoots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shoot_staff_shoot_id_fkey"
      columns: ["shoot_id"]
isOneToOne: false
      referencedRelation: "shoots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shoot_staff_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"shoot_status_log": {
                  Row: {
                    "changed_at": string,"changed_by": string | null,"from_status": Database["public"]['Enums']["shoot_status"] | null,"id": number,"shoot_id": string,"to_status": Database["public"]['Enums']["shoot_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "changed_at"?: string,"changed_by"?: string | null,"from_status"?: Database["public"]['Enums']["shoot_status"] | null,"id"?: never,"shoot_id": string,"to_status": Database["public"]['Enums']["shoot_status"]
                  }
                  Update: {
                    "changed_at"?: string,"changed_by"?: string | null,"from_status"?: Database["public"]['Enums']["shoot_status"] | null,"id"?: never,"shoot_id"?: string,"to_status"?: Database["public"]['Enums']["shoot_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "shoot_status_log_changed_by_fkey"
      columns: ["changed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shoot_status_log_shoot_id_fkey"
      columns: ["shoot_id"]
isOneToOne: false
      referencedRelation: "my_shoots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shoot_status_log_shoot_id_fkey"
      columns: ["shoot_id"]
isOneToOne: false
      referencedRelation: "shoots"
      referencedColumns: ["id"]
    }
                  ]
                },"shoots": {
                  Row: {
                    "brief": string | null,"client_id": string,"created_at": string,"created_by": string | null,"end_time": string,"id": string,"is_sample": boolean,"location": string | null,"onsite_contact": string | null,"payment_status": Database["public"]['Enums']["shoot_payment_status"],"shoot_date": string,"start_time": string,"status": Database["public"]['Enums']["shoot_status"],"title": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brief"?: string | null,"client_id": string,"created_at"?: string,"created_by"?: string | null,"end_time": string,"id"?: string,"is_sample"?: boolean,"location"?: string | null,"onsite_contact"?: string | null,"payment_status"?: Database["public"]['Enums']["shoot_payment_status"],"shoot_date": string,"start_time": string,"status"?: Database["public"]['Enums']["shoot_status"],"title"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "brief"?: string | null,"client_id"?: string,"created_at"?: string,"created_by"?: string | null,"end_time"?: string,"id"?: string,"is_sample"?: boolean,"location"?: string | null,"onsite_contact"?: string | null,"payment_status"?: Database["public"]['Enums']["shoot_payment_status"],"shoot_date"?: string,"start_time"?: string,"status"?: Database["public"]['Enums']["shoot_status"],"title"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shoots_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shoots_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"tasks": {
                  Row: {
                    "client_id": string | null,"created_at": string,"created_by": string | null,"deadline": string | null,"editor_id": string | null,"id": string,"is_sample": boolean,"links": string | null,"revision_count": number,"shoot_id": string | null,"status": Database["public"]['Enums']["task_status"],"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"deadline"?: string | null,"editor_id"?: string | null,"id"?: string,"is_sample"?: boolean,"links"?: string | null,"revision_count"?: number,"shoot_id"?: string | null,"status"?: Database["public"]['Enums']["task_status"],"title": string
                  }
                  Update: {
                    "client_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"deadline"?: string | null,"editor_id"?: string | null,"id"?: string,"is_sample"?: boolean,"links"?: string | null,"revision_count"?: number,"shoot_id"?: string | null,"status"?: Database["public"]['Enums']["task_status"],"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_editor_id_fkey"
      columns: ["editor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_shoot_id_fkey"
      columns: ["shoot_id"]
isOneToOne: false
      referencedRelation: "my_shoots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_shoot_id_fkey"
      columns: ["shoot_id"]
isOneToOne: false
      referencedRelation: "shoots"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "my_shoots": {
                  Row: {
                    "brief": string | null,"client_name": string,"end_time": string,"equipment": string | null,"id": string,"location": string | null,"onsite_contact": string | null,"shoot_date": string,"start_time": string,"status": Database["public"]['Enums']["shoot_status"],"team": string | null,"title": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "booking_conflicts":
{ Args: { "p_date": string,"p_end": string,"p_equipment_ids": (string)[],"p_ignore_shoot"?: string,"p_staff_ids": (string)[],"p_start": string }; Returns: {
              "client": string,"end_time": string,"kind": string,"name": string,"shoot_id": string,"start_time": string
            }[]
                           },
"mark_as_shot":
{ Args: { "p_actual_end": string,"p_actual_start": string,"p_cash_collected"?: number,"p_content_ideas"?: string,"p_expenses"?: Json,"p_footage_link": string,"p_issues"?: string,"p_shoot_id": string,"p_what_was_shot": string }; Returns: undefined
                           }
          }
          Enums: {
            "app_role": "owner"|"manager"|"staff","shoot_payment_status": "unpaid"|"advance_paid"|"paid"|"included_in_package","shoot_status": "pending"|"shot"|"editing"|"client_review"|"delivered"|"cancelled","task_status": "todo"|"in_progress"|"in_review"|"done"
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
            "app_role": ["owner", "manager", "staff"],"shoot_payment_status": ["unpaid", "advance_paid", "paid", "included_in_package"],"shoot_status": ["pending", "shot", "editing", "client_review", "delivered", "cancelled"],"task_status": ["todo", "in_progress", "in_review", "done"]
          }
        }
} as const
