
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
            "advance_recoveries": {
                  Row: {
                    "advance_id": string,"amount": number,"id": string,"slip_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "advance_id": string,"amount": number,"id"?: string,"slip_id": string
                  }
                  Update: {
                    "advance_id"?: string,"amount"?: number,"id"?: string,"slip_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "advance_recoveries_advance_id_fkey"
      columns: ["advance_id"]
isOneToOne: false
      referencedRelation: "advances"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "advance_recoveries_slip_id_fkey"
      columns: ["slip_id"]
isOneToOne: false
      referencedRelation: "salary_slips"
      referencedColumns: ["id"]
    }
                  ]
                },"advances": {
                  Row: {
                    "amount": number,"created_at": string,"given_on": string,"id": string,"is_sample": boolean,"mode": Database["public"]['Enums']["payment_mode"],"monthly_cut": number | null,"note": string | null,"staff_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"given_on"?: string,"id"?: string,"is_sample"?: boolean,"mode"?: Database["public"]['Enums']["payment_mode"],"monthly_cut"?: number | null,"note"?: string | null,"staff_id": string
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"given_on"?: string,"id"?: string,"is_sample"?: boolean,"mode"?: Database["public"]['Enums']["payment_mode"],"monthly_cut"?: number | null,"note"?: string | null,"staff_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "advances_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"agency_settings": {
                  Row: {
                    "account_name": string | null,"account_number": string | null,"address": string | null,"bank_name": string | null,"bill_footer": string | null,"business_name": string,"city": string | null,"default_sac": string | null,"email": string | null,"gst_number": string | null,"gst_rate": number,"gst_registered": boolean,"id": number,"ifsc": string | null,"invoice_prefix": string,"payment_terms_days": number,"phone": string | null,"state": string | null,"tagline": string | null,"updated_at": string,"upi_id": string | null,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "account_name"?: string | null,"account_number"?: string | null,"address"?: string | null,"bank_name"?: string | null,"bill_footer"?: string | null,"business_name"?: string,"city"?: string | null,"default_sac"?: string | null,"email"?: string | null,"gst_number"?: string | null,"gst_rate"?: number,"gst_registered"?: boolean,"id"?: number,"ifsc"?: string | null,"invoice_prefix"?: string,"payment_terms_days"?: number,"phone"?: string | null,"state"?: string | null,"tagline"?: string | null,"updated_at"?: string,"upi_id"?: string | null,"website"?: string | null
                  }
                  Update: {
                    "account_name"?: string | null,"account_number"?: string | null,"address"?: string | null,"bank_name"?: string | null,"bill_footer"?: string | null,"business_name"?: string,"city"?: string | null,"default_sac"?: string | null,"email"?: string | null,"gst_number"?: string | null,"gst_rate"?: number,"gst_registered"?: boolean,"id"?: number,"ifsc"?: string | null,"invoice_prefix"?: string,"payment_terms_days"?: number,"phone"?: string | null,"state"?: string | null,"tagline"?: string | null,"updated_at"?: string,"upi_id"?: string | null,"website"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"bonuses": {
                  Row: {
                    "amount": number,"created_at": string,"id": string,"is_sample": boolean,"month": string,"reason": string,"slip_id": string | null,"staff_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"id"?: string,"is_sample"?: boolean,"month": string,"reason": string,"slip_id"?: string | null,"staff_id": string
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"id"?: string,"is_sample"?: boolean,"month"?: string,"reason"?: string,"slip_id"?: string | null,"staff_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bonuses_slip_id_fkey"
      columns: ["slip_id"]
isOneToOne: false
      referencedRelation: "salary_slips"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bonuses_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"client_handlers": {
                  Row: {
                    "client_id": string,"created_at": string,"end_date": string | null,"id": string,"is_sample": boolean,"monthly_amount": number,"notes": string | null,"staff_id": string,"start_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client_id": string,"created_at"?: string,"end_date"?: string | null,"id"?: string,"is_sample"?: boolean,"monthly_amount": number,"notes"?: string | null,"staff_id": string,"start_date"?: string
                  }
                  Update: {
                    "client_id"?: string,"created_at"?: string,"end_date"?: string | null,"id"?: string,"is_sample"?: boolean,"monthly_amount"?: number,"notes"?: string | null,"staff_id"?: string,"start_date"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "client_handlers_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "client_handlers_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"client_packages": {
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
                },"ideas": {
                  Row: {
                    "added_by": string | null,"client_id": string | null,"created_at": string,"details": string | null,"format": string,"id": string,"is_sample": boolean,"reference_link": string | null,"shoot_id": string | null,"status": string,"task_id": string | null,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_by"?: string | null,"client_id"?: string | null,"created_at"?: string,"details"?: string | null,"format"?: string,"id"?: string,"is_sample"?: boolean,"reference_link"?: string | null,"shoot_id"?: string | null,"status"?: string,"task_id"?: string | null,"title": string
                  }
                  Update: {
                    "added_by"?: string | null,"client_id"?: string | null,"created_at"?: string,"details"?: string | null,"format"?: string,"id"?: string,"is_sample"?: boolean,"reference_link"?: string | null,"shoot_id"?: string | null,"status"?: string,"task_id"?: string | null,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ideas_added_by_fkey"
      columns: ["added_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ideas_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ideas_shoot_id_fkey"
      columns: ["shoot_id"]
isOneToOne: false
      referencedRelation: "my_shoots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ideas_shoot_id_fkey"
      columns: ["shoot_id"]
isOneToOne: false
      referencedRelation: "shoots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ideas_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "my_tasks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ideas_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id"]
    }
                  ]
                },"invoice_items": {
                  Row: {
                    "amount": number | null,"description": string,"id": string,"invoice_id": string,"position": number,"quantity": number,"rate": number,"sac": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount"?: never,"description": string,"id"?: string,"invoice_id": string,"position"?: number,"quantity"?: number,"rate": number,"sac"?: string | null
                  }
                  Update: {
                    "amount"?: never,"description"?: string,"id"?: string,"invoice_id"?: string,"position"?: number,"quantity"?: number,"rate"?: number,"sac"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoice_items_invoice_id_fkey"
      columns: ["invoice_id"]
isOneToOne: false
      referencedRelation: "invoice_summary"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoice_items_invoice_id_fkey"
      columns: ["invoice_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id"]
    }
                  ]
                },"invoices": {
                  Row: {
                    "bill_month": string | null,"cancelled_at": string | null,"cancelled_by": string | null,"client_id": string,"created_at": string,"created_by": string | null,"discount": number,"due_date": string,"financial_year": string,"id": string,"invoice_no": string,"is_sample": boolean,"issue_date": string,"notes": string | null,"seq": number,"status": Database["public"]['Enums']["invoice_status"],"subtotal": number,"tax_amount": number,"tax_rate": number,"tax_type": string,"total": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bill_month"?: string | null,"cancelled_at"?: string | null,"cancelled_by"?: string | null,"client_id": string,"created_at"?: string,"created_by"?: string | null,"discount"?: number,"due_date": string,"financial_year": string,"id"?: string,"invoice_no": string,"is_sample"?: boolean,"issue_date": string,"notes"?: string | null,"seq": number,"status"?: Database["public"]['Enums']["invoice_status"],"subtotal"?: number,"tax_amount"?: number,"tax_rate"?: number,"tax_type"?: string,"total"?: number,"updated_at"?: string
                  }
                  Update: {
                    "bill_month"?: string | null,"cancelled_at"?: string | null,"cancelled_by"?: string | null,"client_id"?: string,"created_at"?: string,"created_by"?: string | null,"discount"?: number,"due_date"?: string,"financial_year"?: string,"id"?: string,"invoice_no"?: string,"is_sample"?: boolean,"issue_date"?: string,"notes"?: string | null,"seq"?: number,"status"?: Database["public"]['Enums']["invoice_status"],"subtotal"?: number,"tax_amount"?: number,"tax_rate"?: number,"tax_type"?: string,"total"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoices_cancelled_by_fkey"
      columns: ["cancelled_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"leaves": {
                  Row: {
                    "created_at": string,"decided_at": string | null,"decided_by": string | null,"from_date": string,"half_day": boolean,"id": string,"is_sample": boolean,"reason": string | null,"requested_by": string | null,"staff_id": string,"status": Database["public"]['Enums']["leave_status"],"to_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"from_date": string,"half_day"?: boolean,"id"?: string,"is_sample"?: boolean,"reason"?: string | null,"requested_by"?: string | null,"staff_id": string,"status"?: Database["public"]['Enums']["leave_status"],"to_date": string
                  }
                  Update: {
                    "created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"from_date"?: string,"half_day"?: boolean,"id"?: string,"is_sample"?: boolean,"reason"?: string | null,"requested_by"?: string | null,"staff_id"?: string,"status"?: Database["public"]['Enums']["leave_status"],"to_date"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "leaves_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leaves_requested_by_fkey"
      columns: ["requested_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leaves_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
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
                },"overtime": {
                  Row: {
                    "amount": number,"created_at": string,"created_by": string | null,"decided_at": string | null,"decided_by": string | null,"hours": number,"id": string,"is_sample": boolean,"reason": string,"shoot_id": string | null,"slip_id": string | null,"source": string,"staff_id": string,"status": Database["public"]['Enums']["approval_status"],"work_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount"?: number,"created_at"?: string,"created_by"?: string | null,"decided_at"?: string | null,"decided_by"?: string | null,"hours": number,"id"?: string,"is_sample"?: boolean,"reason": string,"shoot_id"?: string | null,"slip_id"?: string | null,"source"?: string,"staff_id": string,"status"?: Database["public"]['Enums']["approval_status"],"work_date": string
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"created_by"?: string | null,"decided_at"?: string | null,"decided_by"?: string | null,"hours"?: number,"id"?: string,"is_sample"?: boolean,"reason"?: string,"shoot_id"?: string | null,"slip_id"?: string | null,"source"?: string,"staff_id"?: string,"status"?: Database["public"]['Enums']["approval_status"],"work_date"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "overtime_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "overtime_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "overtime_shoot_id_fkey"
      columns: ["shoot_id"]
isOneToOne: false
      referencedRelation: "my_shoots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "overtime_shoot_id_fkey"
      columns: ["shoot_id"]
isOneToOne: false
      referencedRelation: "shoots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "overtime_slip_id_fkey"
      columns: ["slip_id"]
isOneToOne: false
      referencedRelation: "salary_slips"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "overtime_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"packages": {
                  Row: {
                    "created_at": string,"deliverables": string | null,"id": string,"is_active": boolean,"is_sample": boolean,"name": string,"photos_per_month": number,"posts_per_month": number,"price": number,"reels_per_month": number,"revisions": number,"shoots_per_month": number,"videos_per_month": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deliverables"?: string | null,"id"?: string,"is_active"?: boolean,"is_sample"?: boolean,"name": string,"photos_per_month"?: number,"posts_per_month"?: number,"price"?: number,"reels_per_month"?: number,"revisions"?: number,"shoots_per_month"?: number,"videos_per_month"?: number
                  }
                  Update: {
                    "created_at"?: string,"deliverables"?: string | null,"id"?: string,"is_active"?: boolean,"is_sample"?: boolean,"name"?: string,"photos_per_month"?: number,"posts_per_month"?: number,"price"?: number,"reels_per_month"?: number,"revisions"?: number,"shoots_per_month"?: number,"videos_per_month"?: number
                  }
                  Relationships: [
                    
                  ]
                },"payments": {
                  Row: {
                    "amount": number,"created_at": string,"id": string,"invoice_id": string,"is_advance": boolean,"is_sample": boolean,"mode": Database["public"]['Enums']["payment_mode"],"notes": string | null,"paid_on": string,"recorded_by": string | null,"reference": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"id"?: string,"invoice_id": string,"is_advance"?: boolean,"is_sample"?: boolean,"mode"?: Database["public"]['Enums']["payment_mode"],"notes"?: string | null,"paid_on"?: string,"recorded_by"?: string | null,"reference"?: string | null
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"id"?: string,"invoice_id"?: string,"is_advance"?: boolean,"is_sample"?: boolean,"mode"?: Database["public"]['Enums']["payment_mode"],"notes"?: string | null,"paid_on"?: string,"recorded_by"?: string | null,"reference"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_invoice_id_fkey"
      columns: ["invoice_id"]
isOneToOne: false
      referencedRelation: "invoice_summary"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_invoice_id_fkey"
      columns: ["invoice_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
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
                },"reminders": {
                  Row: {
                    "created_at": string,"created_by": string,"for_user": string,"id": string,"is_sample": boolean,"link": string | null,"message": string,"remind_at": string,"repeat": string,"sent_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string,"for_user"?: string,"id"?: string,"is_sample"?: boolean,"link"?: string | null,"message": string,"remind_at": string,"repeat"?: string,"sent_at"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"for_user"?: string,"id"?: string,"is_sample"?: boolean,"link"?: string | null,"message"?: string,"remind_at"?: string,"repeat"?: string,"sent_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "reminders_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reminders_for_user_fkey"
      columns: ["for_user"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"salary_slips": {
                  Row: {
                    "account_number": string | null,"bank_name": string | null,"days_in_month": number,"deductions": number,"earnings": number,"finalised_at": string,"finalised_by": string | null,"financial_year": string,"id": string,"ifsc": string | null,"is_sample": boolean,"leave_days": number,"lines": NonNullable<Json>,"month": string,"notes": NonNullable<Json>,"paid_leave_allowance": number,"paid_mode": Database["public"]['Enums']["payment_mode"] | null,"paid_on": string | null,"paid_ref": string | null,"pay_upi": string | null,"payable": number,"seq": number,"slip_no": string,"staff_id": string,"staff_name": string,"staff_role": Database["public"]['Enums']["app_role"],"status": Database["public"]['Enums']["slip_status"],"unpaid_days": number
                  }
                  ComputedFields: never
                  Insert: {
                    "account_number"?: string | null,"bank_name"?: string | null,"days_in_month": number,"deductions"?: number,"earnings"?: number,"finalised_at"?: string,"finalised_by"?: string | null,"financial_year": string,"id"?: string,"ifsc"?: string | null,"is_sample"?: boolean,"leave_days"?: number,"lines"?: NonNullable<Json>,"month": string,"notes"?: NonNullable<Json>,"paid_leave_allowance"?: number,"paid_mode"?: Database["public"]['Enums']["payment_mode"] | null,"paid_on"?: string | null,"paid_ref"?: string | null,"pay_upi"?: string | null,"payable"?: number,"seq": number,"slip_no": string,"staff_id": string,"staff_name": string,"staff_role": Database["public"]['Enums']["app_role"],"status"?: Database["public"]['Enums']["slip_status"],"unpaid_days"?: number
                  }
                  Update: {
                    "account_number"?: string | null,"bank_name"?: string | null,"days_in_month"?: number,"deductions"?: number,"earnings"?: number,"finalised_at"?: string,"finalised_by"?: string | null,"financial_year"?: string,"id"?: string,"ifsc"?: string | null,"is_sample"?: boolean,"leave_days"?: number,"lines"?: NonNullable<Json>,"month"?: string,"notes"?: NonNullable<Json>,"paid_leave_allowance"?: number,"paid_mode"?: Database["public"]['Enums']["payment_mode"] | null,"paid_on"?: string | null,"paid_ref"?: string | null,"pay_upi"?: string | null,"payable"?: number,"seq"?: number,"slip_no"?: string,"staff_id"?: string,"staff_name"?: string,"staff_role"?: Database["public"]['Enums']["app_role"],"status"?: Database["public"]['Enums']["slip_status"],"unpaid_days"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "salary_slips_finalised_by_fkey"
      columns: ["finalised_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "salary_slips_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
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
                    "added_by": string,"amount": number,"approved": boolean | null,"bill_photo_path": string | null,"created_at": string,"decided_at": string | null,"decided_by": string | null,"description": string,"id": string,"is_sample": boolean,"shoot_id": string,"slip_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "added_by": string,"amount": number,"approved"?: boolean | null,"bill_photo_path"?: string | null,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"description": string,"id"?: string,"is_sample"?: boolean,"shoot_id": string,"slip_id"?: string | null
                  }
                  Update: {
                    "added_by"?: string,"amount"?: number,"approved"?: boolean | null,"bill_photo_path"?: string | null,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"description"?: string,"id"?: string,"is_sample"?: boolean,"shoot_id"?: string,"slip_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "shoot_expenses_added_by_fkey"
      columns: ["added_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shoot_expenses_decided_by_fkey"
      columns: ["decided_by"]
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
    },{
      foreignKeyName: "shoot_expenses_slip_id_fkey"
      columns: ["slip_id"]
isOneToOne: false
      referencedRelation: "salary_slips"
      referencedColumns: ["id"]
    }
                  ]
                },"shoot_pay": {
                  Row: {
                    "amount": number,"created_at": string,"decided_at": string | null,"decided_by": string | null,"id": string,"is_sample": boolean,"shoot_id": string,"slip_id": string | null,"staff_id": string,"status": Database["public"]['Enums']["approval_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"id"?: string,"is_sample"?: boolean,"shoot_id": string,"slip_id"?: string | null,"staff_id": string,"status"?: Database["public"]['Enums']["approval_status"]
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"id"?: string,"is_sample"?: boolean,"shoot_id"?: string,"slip_id"?: string | null,"staff_id"?: string,"status"?: Database["public"]['Enums']["approval_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "shoot_pay_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shoot_pay_shoot_id_fkey"
      columns: ["shoot_id"]
isOneToOne: false
      referencedRelation: "my_shoots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shoot_pay_shoot_id_fkey"
      columns: ["shoot_id"]
isOneToOne: false
      referencedRelation: "shoots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shoot_pay_slip_id_fkey"
      columns: ["slip_id"]
isOneToOne: false
      referencedRelation: "salary_slips"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shoot_pay_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "profiles"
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
                },"staff_pay": {
                  Row: {
                    "account_number": string | null,"bank_name": string | null,"fixed_salary": number,"ifsc": string | null,"is_sample": boolean,"joining_date": string | null,"normal_shoot_hours": number,"notes": string | null,"overtime_rate": number,"paid_leaves_per_month": number,"pan": string | null,"pay_upi": string | null,"per_shoot_rate": number,"staff_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_number"?: string | null,"bank_name"?: string | null,"fixed_salary"?: number,"ifsc"?: string | null,"is_sample"?: boolean,"joining_date"?: string | null,"normal_shoot_hours"?: number,"notes"?: string | null,"overtime_rate"?: number,"paid_leaves_per_month"?: number,"pan"?: string | null,"pay_upi"?: string | null,"per_shoot_rate"?: number,"staff_id": string,"updated_at"?: string
                  }
                  Update: {
                    "account_number"?: string | null,"bank_name"?: string | null,"fixed_salary"?: number,"ifsc"?: string | null,"is_sample"?: boolean,"joining_date"?: string | null,"normal_shoot_hours"?: number,"notes"?: string | null,"overtime_rate"?: number,"paid_leaves_per_month"?: number,"pan"?: string | null,"pay_upi"?: string | null,"per_shoot_rate"?: number,"staff_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_pay_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"task_comments": {
                  Row: {
                    "author_id": string,"body": string,"created_at": string,"id": string,"task_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string,"body": string,"created_at"?: string,"id"?: string,"task_id": string
                  }
                  Update: {
                    "author_id"?: string,"body"?: string,"created_at"?: string,"id"?: string,"task_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "task_comments_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "task_comments_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "my_tasks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "task_comments_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id"]
    }
                  ]
                },"task_log": {
                  Row: {
                    "changed_at": string,"changed_by": string | null,"from_status": Database["public"]['Enums']["task_status"] | null,"id": number,"note": string | null,"task_id": string,"to_status": Database["public"]['Enums']["task_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "changed_at"?: string,"changed_by"?: string | null,"from_status"?: Database["public"]['Enums']["task_status"] | null,"id"?: never,"note"?: string | null,"task_id": string,"to_status": Database["public"]['Enums']["task_status"]
                  }
                  Update: {
                    "changed_at"?: string,"changed_by"?: string | null,"from_status"?: Database["public"]['Enums']["task_status"] | null,"id"?: never,"note"?: string | null,"task_id"?: string,"to_status"?: Database["public"]['Enums']["task_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "task_log_changed_by_fkey"
      columns: ["changed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "task_log_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "my_tasks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "task_log_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id"]
    }
                  ]
                },"tasks": {
                  Row: {
                    "client_id": string | null,"created_at": string,"created_by": string | null,"deadline": string | null,"delivered_photos": number,"delivered_posts": number,"delivered_reels": number,"delivered_videos": number,"description": string | null,"done_by": string | null,"done_on": string | null,"editor_id": string | null,"final_link": string | null,"id": string,"is_sample": boolean,"links": string | null,"priority": string,"revision_count": number,"shoot_id": string | null,"status": Database["public"]['Enums']["task_status"],"task_type": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"deadline"?: string | null,"delivered_photos"?: number,"delivered_posts"?: number,"delivered_reels"?: number,"delivered_videos"?: number,"description"?: string | null,"done_by"?: string | null,"done_on"?: string | null,"editor_id"?: string | null,"final_link"?: string | null,"id"?: string,"is_sample"?: boolean,"links"?: string | null,"priority"?: string,"revision_count"?: number,"shoot_id"?: string | null,"status"?: Database["public"]['Enums']["task_status"],"task_type"?: string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "client_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"deadline"?: string | null,"delivered_photos"?: number,"delivered_posts"?: number,"delivered_reels"?: number,"delivered_videos"?: number,"description"?: string | null,"done_by"?: string | null,"done_on"?: string | null,"editor_id"?: string | null,"final_link"?: string | null,"id"?: string,"is_sample"?: boolean,"links"?: string | null,"priority"?: string,"revision_count"?: number,"shoot_id"?: string | null,"status"?: Database["public"]['Enums']["task_status"],"task_type"?: string,"title"?: string,"updated_at"?: string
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
      foreignKeyName: "tasks_done_by_fkey"
      columns: ["done_by"]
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
            "ideas_view": {
                  Row: {
                    "added_by": string | null,"added_by_name": string | null,"client_id": string | null,"client_name": string | null,"created_at": string,"details": string | null,"format": string,"id": string,"is_sample": boolean,"reference_link": string | null,"shoot_id": string | null,"status": string,"task_id": string | null,"title": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "ideas_added_by_fkey"
      columns: ["added_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ideas_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ideas_shoot_id_fkey"
      columns: ["shoot_id"]
isOneToOne: false
      referencedRelation: "my_shoots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ideas_shoot_id_fkey"
      columns: ["shoot_id"]
isOneToOne: false
      referencedRelation: "shoots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ideas_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "my_tasks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ideas_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id"]
    }
                  ]
                },"invoice_summary": {
                  Row: {
                    "balance": number | null,"bill_month": string | null,"cancelled_at": string | null,"cancelled_by": string | null,"client_id": string,"client_name": string,"client_phone": string | null,"contact_person": string | null,"created_at": string,"created_by": string | null,"discount": number,"due_date": string,"financial_year": string,"id": string,"invoice_no": string,"is_sample": boolean,"issue_date": string,"notes": string | null,"paid": number | null,"payment_state": string | null,"seq": number,"status": Database["public"]['Enums']["invoice_status"],"subtotal": number,"tax_amount": number,"tax_rate": number,"tax_type": string,"total": number,"updated_at": string,"whatsapp": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "invoices_cancelled_by_fkey"
      columns: ["cancelled_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"my_shoots": {
                  Row: {
                    "brief": string | null,"client_id": string,"client_name": string,"end_time": string,"equipment": string | null,"id": string,"location": string | null,"onsite_contact": string | null,"shoot_date": string,"start_time": string,"status": Database["public"]['Enums']["shoot_status"],"team": string | null,"title": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "shoots_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    }
                  ]
                },"my_tasks": {
                  Row: {
                    "client_name": string | null,"created_at": string,"deadline": string | null,"description": string | null,"done_on": string | null,"final_link": string | null,"id": string,"links": string | null,"priority": string,"revision_count": number,"shoot_id": string | null,"status": Database["public"]['Enums']["task_status"],"task_type": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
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
          Functions: {
            "add_task_comment":
{ Args: { "p_body": string,"p_task": string }; Returns: undefined
                           },
"booking_conflicts":
{ Args: { "p_date": string,"p_end": string,"p_equipment_ids": (string)[],"p_ignore_shoot"?: string,"p_staff_ids": (string)[],"p_start": string }; Returns: {
              "client": string,"end_time": string,"kind": string,"name": string,"shoot_id": string,"start_time": string
            }[]
                           },
"claim_overtime":
{ Args: { "p_hours": number,"p_reason": string,"p_shoot_id"?: string,"p_work_date": string }; Returns: string
                           },
"client_edit_summary":
{ Args: { "p_month": string }; Returns: {
              "carried_in": number,"client_id": string,"delivered": number,"included": number,"kind": string,"remaining": number
            }[]
                           },
"client_month_summary":
{ Args: { "p_month": string }; Returns: {
              "booked_pending": number,"carried_in": number,"client_id": string,"client_name": string,"done": number,"missed_shoots": string,"next_shoot": string,"overdue": number,"package_ends": string,"package_name": string,"package_shoots": number,"payment_due": number,"remaining": number
            }[]
                           },
"complete_task":
{ Args: { "p_final_link"?: string,"p_photos"?: number,"p_posts"?: number,"p_reels"?: number,"p_task": string,"p_videos"?: number }; Returns: undefined
                           },
"decide_item":
{ Args: { "p_amount"?: number,"p_approve": boolean,"p_id": string,"p_kind": string }; Returns: undefined
                           },
"finalise_salary":
{ Args: { "p_adjustment"?: number,"p_adjustment_note"?: string,"p_advance_cuts"?: Json,"p_month": string,"p_staff": string }; Returns: string
                           },
"leave_clashes":
{ Args: { "p_date": string,"p_staff_ids": (string)[] }; Returns: {
              "from_date": string,"half_day": boolean,"name": string,"status": Database["public"]['Enums']["leave_status"],"to_date": string
            }[]
                           },
"mark_as_shot":
{ Args: { "p_actual_end": string,"p_actual_start": string,"p_cash_collected"?: number,"p_content_ideas"?: string,"p_expenses"?: Json,"p_footage_link": string,"p_issues"?: string,"p_shoot_id": string,"p_what_was_shot": string }; Returns: undefined
                           },
"move_task":
{ Args: { "p_note"?: string,"p_status": Database["public"]['Enums']["task_status"],"p_task": string }; Returns: undefined
                           },
"reopen_salary":
{ Args: { "p_slip": string }; Returns: undefined
                           },
"request_leave":
{ Args: { "p_from": string,"p_half_day"?: boolean,"p_reason"?: string,"p_staff"?: string,"p_to": string }; Returns: string
                           },
"salary_preview":
{ Args: { "p_month": string,"p_staff"?: string }; Returns: {
              "calc": Json,"full_name": string,"is_active": boolean,"payable": number,"role": Database["public"]['Enums']["app_role"],"slip_id": string,"slip_no": string,"slip_status": Database["public"]['Enums']["slip_status"],"staff_id": string
            }[]
                           },
"save_invoice":
{ Args: { "p_bill_month"?: string,"p_client_id": string,"p_discount"?: number,"p_due_date": string,"p_id": string,"p_issue_date": string,"p_items": Json,"p_notes"?: string }; Returns: string
                           },
"send_back_task":
{ Args: { "p_note": string,"p_task": string }; Returns: number
                           },
"set_salary_paid":
{ Args: { "p_mode"?: Database["public"]['Enums']["payment_mode"],"p_paid": boolean,"p_paid_on"?: string,"p_ref"?: string,"p_slip": string }; Returns: undefined
                           },
"set_task_link":
{ Args: { "p_final_link": string,"p_task": string }; Returns: undefined
                           }
          }
          Enums: {
            "app_role": "owner"|"manager"|"staff","approval_status": "waiting"|"approved"|"rejected","invoice_status": "draft"|"sent"|"cancelled","leave_status": "requested"|"approved"|"rejected","payment_mode": "upi"|"cash"|"bank_transfer"|"cheque"|"card"|"other","shoot_payment_status": "unpaid"|"advance_paid"|"paid"|"included_in_package","shoot_status": "pending"|"shot"|"editing"|"client_review"|"delivered"|"cancelled","slip_status": "finalised"|"paid","task_status": "todo"|"in_progress"|"in_review"|"done"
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
            "app_role": ["owner", "manager", "staff"],"approval_status": ["waiting", "approved", "rejected"],"invoice_status": ["draft", "sent", "cancelled"],"leave_status": ["requested", "approved", "rejected"],"payment_mode": ["upi", "cash", "bank_transfer", "cheque", "card", "other"],"shoot_payment_status": ["unpaid", "advance_paid", "paid", "included_in_package"],"shoot_status": ["pending", "shot", "editing", "client_review", "delivered", "cancelled"],"slip_status": ["finalised", "paid"],"task_status": ["todo", "in_progress", "in_review", "done"]
          }
        }
} as const
