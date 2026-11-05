
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "addresses": {
                  Row: {
                    "city": string,"country": string,"created_at": string,"full_name": string,"id": string,"is_default": boolean,"label": string | null,"landmark": string | null,"line1": string,"line2": string | null,"phone": string,"postal_code": string,"state": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "city": string,"country"?: string,"created_at"?: string,"full_name": string,"id"?: string,"is_default"?: boolean,"label"?: string | null,"landmark"?: string | null,"line1": string,"line2"?: string | null,"phone": string,"postal_code": string,"state": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "city"?: string,"country"?: string,"created_at"?: string,"full_name"?: string,"id"?: string,"is_default"?: boolean,"label"?: string | null,"landmark"?: string | null,"line1"?: string,"line2"?: string | null,"phone"?: string,"postal_code"?: string,"state"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"admin_audit_logs": {
                  Row: {
                    "action": string,"actor_email": string | null,"actor_id": string | null,"created_at": string,"entity_id": string | null,"entity_type": string,"id": string,"ip_address": string | null,"metadata": NonNullable<Json>,"summary": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_email"?: string | null,"actor_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type": string,"id"?: string,"ip_address"?: string | null,"metadata"?: NonNullable<Json>,"summary"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_email"?: string | null,"actor_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type"?: string,"id"?: string,"ip_address"?: string | null,"metadata"?: NonNullable<Json>,"summary"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"advisory_recommendations": {
                  Row: {
                    "artwork_id": string,"created_at": string,"note": string | null,"request_id": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "artwork_id": string,"created_at"?: string,"note"?: string | null,"request_id": string,"sort_order"?: number
                  }
                  Update: {
                    "artwork_id"?: string,"created_at"?: string,"note"?: string | null,"request_id"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "advisory_recommendations_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artwork_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "advisory_recommendations_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artworks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "advisory_recommendations_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "advisory_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"advisory_requests": {
                  Row: {
                    "assigned_to": string | null,"budget_max_paise": number | null,"budget_min_paise": number | null,"created_at": string,"email": string,"id": string,"interior_style": string | null,"name": string,"phone": string | null,"preferred_colors": (string)[],"preferred_mediums": (string)[],"preferred_styles": (string)[],"reference_image_paths": (string)[],"requirements": string | null,"responded_at": string | null,"response_message": string | null,"room_type": string,"status": Database["public"]['Enums']["advisory_status"],"updated_at": string,"user_id": string | null,"wall_height_cm": number | null,"wall_width_cm": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_to"?: string | null,"budget_max_paise"?: number | null,"budget_min_paise"?: number | null,"created_at"?: string,"email": string,"id"?: string,"interior_style"?: string | null,"name": string,"phone"?: string | null,"preferred_colors"?: (string)[],"preferred_mediums"?: (string)[],"preferred_styles"?: (string)[],"reference_image_paths"?: (string)[],"requirements"?: string | null,"responded_at"?: string | null,"response_message"?: string | null,"room_type": string,"status"?: Database["public"]['Enums']["advisory_status"],"updated_at"?: string,"user_id"?: string | null,"wall_height_cm"?: number | null,"wall_width_cm"?: number | null
                  }
                  Update: {
                    "assigned_to"?: string | null,"budget_max_paise"?: number | null,"budget_min_paise"?: number | null,"created_at"?: string,"email"?: string,"id"?: string,"interior_style"?: string | null,"name"?: string,"phone"?: string | null,"preferred_colors"?: (string)[],"preferred_mediums"?: (string)[],"preferred_styles"?: (string)[],"reference_image_paths"?: (string)[],"requirements"?: string | null,"responded_at"?: string | null,"response_message"?: string | null,"room_type"?: string,"status"?: Database["public"]['Enums']["advisory_status"],"updated_at"?: string,"user_id"?: string | null,"wall_height_cm"?: number | null,"wall_width_cm"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"analytics_events": {
                  Row: {
                    "artwork_id": string | null,"created_at": string,"event": string,"id": number,"order_id": string | null,"path": string | null,"session_id": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "artwork_id"?: string | null,"created_at"?: string,"event": string,"id"?: never,"order_id"?: string | null,"path"?: string | null,"session_id": string,"user_id"?: string | null
                  }
                  Update: {
                    "artwork_id"?: string | null,"created_at"?: string,"event"?: string,"id"?: never,"order_id"?: string | null,"path"?: string | null,"session_id"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "analytics_events_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artwork_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "analytics_events_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artworks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "analytics_events_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"artwork_attributes": {
                  Row: {
                    "artwork_id": string,"term_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "artwork_id": string,"term_id": string
                  }
                  Update: {
                    "artwork_id"?: string,"term_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "artwork_attributes_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artwork_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "artwork_attributes_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artworks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "artwork_attributes_term_id_fkey"
      columns: ["term_id"]
isOneToOne: false
      referencedRelation: "taxonomy_terms"
      referencedColumns: ["id"]
    }
                  ]
                },"artwork_images": {
                  Row: {
                    "alt_text": string | null,"artwork_id": string,"created_at": string,"height": number | null,"id": string,"is_primary": boolean,"sort_order": number,"storage_path": string | null,"url": string,"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "alt_text"?: string | null,"artwork_id": string,"created_at"?: string,"height"?: number | null,"id"?: string,"is_primary"?: boolean,"sort_order"?: number,"storage_path"?: string | null,"url": string,"width"?: number | null
                  }
                  Update: {
                    "alt_text"?: string | null,"artwork_id"?: string,"created_at"?: string,"height"?: number | null,"id"?: string,"is_primary"?: boolean,"sort_order"?: number,"storage_path"?: string | null,"url"?: string,"width"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "artwork_images_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artwork_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "artwork_images_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artworks"
      referencedColumns: ["id"]
    }
                  ]
                },"artworks": {
                  Row: {
                    "attribute_term_ids": (string)[],"authenticity_details": string | null,"avg_rating": number,"category_id": string,"created_at": string,"created_by": string | null,"depth_cm": number | null,"description": string | null,"edition_number": string | null,"edition_size": number | null,"edition_type": Database["public"]['Enums']["edition_type"],"framing_details": string | null,"has_certificate": boolean,"height_cm": number,"id": string,"is_bestseller": boolean,"is_featured": boolean,"is_framed": boolean,"is_low_stock": boolean | null,"is_trending": boolean,"low_stock_threshold": number,"material": string | null,"max_per_order": number,"orientation": Database["public"]['Enums']["orientation"],"price_paise": number,"published_at": string | null,"ready_to_hang": boolean,"review_count": number,"sale_price_paise": number | null,"sales_count": number,"search_document": unknown,"seo_description": string | null,"seo_title": string | null,"shipping_details": string | null,"ships_in_days": number,"size_class": string | null,"sku": string | null,"slug": string,"status": Database["public"]['Enums']["artwork_status"],"stock_quantity": number,"subcategory_id": string | null,"title": string,"updated_at": string,"view_count": number,"weight_kg": number | null,"width_cm": number,"wishlist_count": number,"year_created": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "attribute_term_ids"?: (string)[],"authenticity_details"?: string | null,"avg_rating"?: number,"category_id": string,"created_at"?: string,"created_by"?: string | null,"depth_cm"?: number | null,"description"?: string | null,"edition_number"?: string | null,"edition_size"?: number | null,"edition_type"?: Database["public"]['Enums']["edition_type"],"framing_details"?: string | null,"has_certificate"?: boolean,"height_cm": number,"id"?: string,"is_bestseller"?: boolean,"is_featured"?: boolean,"is_framed"?: boolean,"is_low_stock"?: never,"is_trending"?: boolean,"low_stock_threshold"?: number,"material"?: string | null,"max_per_order"?: number,"orientation"?: Database["public"]['Enums']["orientation"],"price_paise": number,"published_at"?: string | null,"ready_to_hang"?: boolean,"review_count"?: number,"sale_price_paise"?: number | null,"sales_count"?: number,"search_document"?: unknown,"seo_description"?: string | null,"seo_title"?: string | null,"shipping_details"?: string | null,"ships_in_days"?: number,"size_class"?: never,"sku"?: string | null,"slug": string,"status"?: Database["public"]['Enums']["artwork_status"],"stock_quantity"?: number,"subcategory_id"?: string | null,"title": string,"updated_at"?: string,"view_count"?: number,"weight_kg"?: number | null,"width_cm": number,"wishlist_count"?: number,"year_created"?: number | null
                  }
                  Update: {
                    "attribute_term_ids"?: (string)[],"authenticity_details"?: string | null,"avg_rating"?: number,"category_id"?: string,"created_at"?: string,"created_by"?: string | null,"depth_cm"?: number | null,"description"?: string | null,"edition_number"?: string | null,"edition_size"?: number | null,"edition_type"?: Database["public"]['Enums']["edition_type"],"framing_details"?: string | null,"has_certificate"?: boolean,"height_cm"?: number,"id"?: string,"is_bestseller"?: boolean,"is_featured"?: boolean,"is_framed"?: boolean,"is_low_stock"?: never,"is_trending"?: boolean,"low_stock_threshold"?: number,"material"?: string | null,"max_per_order"?: number,"orientation"?: Database["public"]['Enums']["orientation"],"price_paise"?: number,"published_at"?: string | null,"ready_to_hang"?: boolean,"review_count"?: number,"sale_price_paise"?: number | null,"sales_count"?: number,"search_document"?: unknown,"seo_description"?: string | null,"seo_title"?: string | null,"shipping_details"?: string | null,"ships_in_days"?: number,"size_class"?: never,"sku"?: string | null,"slug"?: string,"status"?: Database["public"]['Enums']["artwork_status"],"stock_quantity"?: number,"subcategory_id"?: string | null,"title"?: string,"updated_at"?: string,"view_count"?: number,"weight_kg"?: number | null,"width_cm"?: number,"wishlist_count"?: number,"year_created"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "artworks_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "artworks_subcategory_id_fkey"
      columns: ["subcategory_id"]
isOneToOne: false
      referencedRelation: "subcategories"
      referencedColumns: ["id"]
    }
                  ]
                },"blog_posts": {
                  Row: {
                    "author_name": string | null,"body_markdown": string,"cover_image_url": string | null,"created_at": string,"created_by": string | null,"excerpt": string | null,"id": string,"published_at": string | null,"reading_minutes": number | null,"seo_description": string | null,"seo_title": string | null,"slug": string,"status": Database["public"]['Enums']["content_status"],"tags": (string)[],"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_name"?: string | null,"body_markdown"?: string,"cover_image_url"?: string | null,"created_at"?: string,"created_by"?: string | null,"excerpt"?: string | null,"id"?: string,"published_at"?: string | null,"reading_minutes"?: number | null,"seo_description"?: string | null,"seo_title"?: string | null,"slug": string,"status"?: Database["public"]['Enums']["content_status"],"tags"?: (string)[],"title": string,"updated_at"?: string
                  }
                  Update: {
                    "author_name"?: string | null,"body_markdown"?: string,"cover_image_url"?: string | null,"created_at"?: string,"created_by"?: string | null,"excerpt"?: string | null,"id"?: string,"published_at"?: string | null,"reading_minutes"?: number | null,"seo_description"?: string | null,"seo_title"?: string | null,"slug"?: string,"status"?: Database["public"]['Enums']["content_status"],"tags"?: (string)[],"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"cart_items": {
                  Row: {
                    "added_at": string,"artwork_id": string,"cart_id": string,"id": string,"quantity": number
                  }
                  ComputedFields: never
                  Insert: {
                    "added_at"?: string,"artwork_id": string,"cart_id": string,"id"?: string,"quantity"?: number
                  }
                  Update: {
                    "added_at"?: string,"artwork_id"?: string,"cart_id"?: string,"id"?: string,"quantity"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "cart_items_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artwork_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cart_items_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artworks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cart_items_cart_id_fkey"
      columns: ["cart_id"]
isOneToOne: false
      referencedRelation: "carts"
      referencedColumns: ["id"]
    }
                  ]
                },"carts": {
                  Row: {
                    "coupon_code": string | null,"created_at": string,"guest_token_hash": string | null,"id": string,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "coupon_code"?: string | null,"created_at"?: string,"guest_token_hash"?: string | null,"id"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "coupon_code"?: string | null,"created_at"?: string,"guest_token_hash"?: string | null,"id"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"categories": {
                  Row: {
                    "created_at": string,"description": string | null,"gst_rate_percent": number | null,"id": string,"image_url": string | null,"is_active": boolean,"name": string,"seo_description": string | null,"seo_title": string | null,"show_in_nav": boolean,"slug": string,"sort_order": number,"term_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string | null,"gst_rate_percent"?: number | null,"id"?: string,"image_url"?: string | null,"is_active"?: boolean,"name": string,"seo_description"?: string | null,"seo_title"?: string | null,"show_in_nav"?: boolean,"slug": string,"sort_order"?: number,"term_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string | null,"gst_rate_percent"?: number | null,"id"?: string,"image_url"?: string | null,"is_active"?: boolean,"name"?: string,"seo_description"?: string | null,"seo_title"?: string | null,"show_in_nav"?: boolean,"slug"?: string,"sort_order"?: number,"term_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "categories_term_id_fkey"
      columns: ["term_id"]
isOneToOne: false
      referencedRelation: "taxonomy_terms"
      referencedColumns: ["id"]
    }
                  ]
                },"collection_artworks": {
                  Row: {
                    "artwork_id": string,"collection_id": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "artwork_id": string,"collection_id": string,"sort_order"?: number
                  }
                  Update: {
                    "artwork_id"?: string,"collection_id"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "collection_artworks_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artwork_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "collection_artworks_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artworks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "collection_artworks_collection_id_fkey"
      columns: ["collection_id"]
isOneToOne: false
      referencedRelation: "collections"
      referencedColumns: ["id"]
    }
                  ]
                },"collections": {
                  Row: {
                    "cover_image_url": string | null,"created_at": string,"description": string | null,"id": string,"is_active": boolean,"is_featured": boolean,"rules": NonNullable<Json>,"seo_description": string | null,"seo_title": string | null,"slug": string,"sort_order": number,"subtitle": string | null,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cover_image_url"?: string | null,"created_at"?: string,"description"?: string | null,"id"?: string,"is_active"?: boolean,"is_featured"?: boolean,"rules"?: NonNullable<Json>,"seo_description"?: string | null,"seo_title"?: string | null,"slug": string,"sort_order"?: number,"subtitle"?: string | null,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "cover_image_url"?: string | null,"created_at"?: string,"description"?: string | null,"id"?: string,"is_active"?: boolean,"is_featured"?: boolean,"rules"?: NonNullable<Json>,"seo_description"?: string | null,"seo_title"?: string | null,"slug"?: string,"sort_order"?: number,"subtitle"?: string | null,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"coupon_usage": {
                  Row: {
                    "coupon_id": string,"created_at": string,"discount_paise": number,"email": string,"id": string,"order_id": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "coupon_id": string,"created_at"?: string,"discount_paise": number,"email": string,"id"?: string,"order_id": string,"user_id"?: string | null
                  }
                  Update: {
                    "coupon_id"?: string,"created_at"?: string,"discount_paise"?: number,"email"?: string,"id"?: string,"order_id"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "coupon_usage_coupon_id_fkey"
      columns: ["coupon_id"]
isOneToOne: false
      referencedRelation: "coupons"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "coupon_usage_order_id_fkey"
      columns: ["order_id"]
isOneToOne: true
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"coupons": {
                  Row: {
                    "category_id": string | null,"code": string,"created_at": string,"created_by": string | null,"description": string | null,"discount_type": Database["public"]['Enums']["coupon_type"],"discount_value": number,"expires_at": string | null,"first_order_only": boolean,"id": string,"is_active": boolean,"max_discount_paise": number | null,"min_cart_paise": number,"per_user_limit": number | null,"starts_at": string | null,"updated_at": string,"usage_limit": number | null,"used_count": number
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id"?: string | null,"code": string,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"discount_type": Database["public"]['Enums']["coupon_type"],"discount_value": number,"expires_at"?: string | null,"first_order_only"?: boolean,"id"?: string,"is_active"?: boolean,"max_discount_paise"?: number | null,"min_cart_paise"?: number,"per_user_limit"?: number | null,"starts_at"?: string | null,"updated_at"?: string,"usage_limit"?: number | null,"used_count"?: number
                  }
                  Update: {
                    "category_id"?: string | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"discount_type"?: Database["public"]['Enums']["coupon_type"],"discount_value"?: number,"expires_at"?: string | null,"first_order_only"?: boolean,"id"?: string,"is_active"?: boolean,"max_discount_paise"?: number | null,"min_cart_paise"?: number,"per_user_limit"?: number | null,"starts_at"?: string | null,"updated_at"?: string,"usage_limit"?: number | null,"used_count"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "coupons_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                },"email_log": {
                  Row: {
                    "created_at": string,"error": string | null,"id": string,"provider": string | null,"provider_message_id": string | null,"related_id": string | null,"related_type": string | null,"status": string,"subject": string,"template": string,"to_email": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"error"?: string | null,"id"?: string,"provider"?: string | null,"provider_message_id"?: string | null,"related_id"?: string | null,"related_type"?: string | null,"status": string,"subject": string,"template": string,"to_email": string
                  }
                  Update: {
                    "created_at"?: string,"error"?: string | null,"id"?: string,"provider"?: string | null,"provider_message_id"?: string | null,"related_id"?: string | null,"related_type"?: string | null,"status"?: string,"subject"?: string,"template"?: string,"to_email"?: string
                  }
                  Relationships: [
                    
                  ]
                },"faqs": {
                  Row: {
                    "answer_markdown": string,"category": string,"created_at": string,"id": string,"is_active": boolean,"question": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answer_markdown": string,"category"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"question": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "answer_markdown"?: string,"category"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"question"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"homepage_banners": {
                  Row: {
                    "created_at": string,"cta_href": string | null,"cta_label": string | null,"ends_at": string | null,"eyebrow": string | null,"id": string,"image_url": string | null,"is_active": boolean,"mobile_image_url": string | null,"placement": string,"sort_order": number,"starts_at": string | null,"subtitle": string | null,"theme": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"cta_href"?: string | null,"cta_label"?: string | null,"ends_at"?: string | null,"eyebrow"?: string | null,"id"?: string,"image_url"?: string | null,"is_active"?: boolean,"mobile_image_url"?: string | null,"placement": string,"sort_order"?: number,"starts_at"?: string | null,"subtitle"?: string | null,"theme"?: string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"cta_href"?: string | null,"cta_label"?: string | null,"ends_at"?: string | null,"eyebrow"?: string | null,"id"?: string,"image_url"?: string | null,"is_active"?: boolean,"mobile_image_url"?: string | null,"placement"?: string,"sort_order"?: number,"starts_at"?: string | null,"subtitle"?: string | null,"theme"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"homepage_sections": {
                  Row: {
                    "config": NonNullable<Json>,"created_at": string,"id": string,"is_active": boolean,"key": string,"sort_order": number,"subtitle": string | null,"title": string | null,"type": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "config"?: NonNullable<Json>,"created_at"?: string,"id"?: string,"is_active"?: boolean,"key": string,"sort_order"?: number,"subtitle"?: string | null,"title"?: string | null,"type": string,"updated_at"?: string
                  }
                  Update: {
                    "config"?: NonNullable<Json>,"created_at"?: string,"id"?: string,"is_active"?: boolean,"key"?: string,"sort_order"?: number,"subtitle"?: string | null,"title"?: string | null,"type"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"inquiries": {
                  Row: {
                    "artwork_id": string | null,"created_at": string,"email": string,"id": string,"message": string,"name": string,"phone": string | null,"replied_at": string | null,"staff_reply": string | null,"status": Database["public"]['Enums']["inquiry_status"],"subject": string | null,"type": Database["public"]['Enums']["inquiry_type"],"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "artwork_id"?: string | null,"created_at"?: string,"email": string,"id"?: string,"message": string,"name": string,"phone"?: string | null,"replied_at"?: string | null,"staff_reply"?: string | null,"status"?: Database["public"]['Enums']["inquiry_status"],"subject"?: string | null,"type": Database["public"]['Enums']["inquiry_type"],"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "artwork_id"?: string | null,"created_at"?: string,"email"?: string,"id"?: string,"message"?: string,"name"?: string,"phone"?: string | null,"replied_at"?: string | null,"staff_reply"?: string | null,"status"?: Database["public"]['Enums']["inquiry_status"],"subject"?: string | null,"type"?: Database["public"]['Enums']["inquiry_type"],"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "inquiries_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artwork_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inquiries_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artworks"
      referencedColumns: ["id"]
    }
                  ]
                },"newsletter_campaigns": {
                  Row: {
                    "body_markdown": string,"created_at": string,"created_by": string | null,"id": string,"preheader": string | null,"recipient_count": number,"sent_at": string | null,"sent_count": number,"status": string,"subject": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body_markdown": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"preheader"?: string | null,"recipient_count"?: number,"sent_at"?: string | null,"sent_count"?: number,"status"?: string,"subject": string,"updated_at"?: string
                  }
                  Update: {
                    "body_markdown"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"preheader"?: string | null,"recipient_count"?: number,"sent_at"?: string | null,"sent_count"?: number,"status"?: string,"subject"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"newsletter_subscribers": {
                  Row: {
                    "email": string,"id": string,"source": string | null,"status": Database["public"]['Enums']["subscriber_status"],"subscribed_at": string,"unsubscribe_token": string,"unsubscribed_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "email": string,"id"?: string,"source"?: string | null,"status"?: Database["public"]['Enums']["subscriber_status"],"subscribed_at"?: string,"unsubscribe_token"?: string,"unsubscribed_at"?: string | null
                  }
                  Update: {
                    "email"?: string,"id"?: string,"source"?: string | null,"status"?: Database["public"]['Enums']["subscriber_status"],"subscribed_at"?: string,"unsubscribe_token"?: string,"unsubscribed_at"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"notifications": {
                  Row: {
                    "body": string | null,"created_at": string,"id": string,"link": string | null,"read_at": string | null,"title": string,"type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"created_at"?: string,"id"?: string,"link"?: string | null,"read_at"?: string | null,"title": string,"type": string,"user_id": string
                  }
                  Update: {
                    "body"?: string | null,"created_at"?: string,"id"?: string,"link"?: string | null,"read_at"?: string | null,"title"?: string,"type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"order_items": {
                  Row: {
                    "artwork_id": string | null,"created_at": string,"discount_paise": number,"edition_type": Database["public"]['Enums']["edition_type"],"id": string,"image_url": string | null,"line_subtotal_paise": number,"order_id": string,"quantity": number,"tax_paise": number,"tax_rate_percent": number,"title": string,"unit_price_paise": number
                  }
                  ComputedFields: never
                  Insert: {
                    "artwork_id"?: string | null,"created_at"?: string,"discount_paise"?: number,"edition_type": Database["public"]['Enums']["edition_type"],"id"?: string,"image_url"?: string | null,"line_subtotal_paise": number,"order_id": string,"quantity": number,"tax_paise"?: number,"tax_rate_percent"?: number,"title": string,"unit_price_paise": number
                  }
                  Update: {
                    "artwork_id"?: string | null,"created_at"?: string,"discount_paise"?: number,"edition_type"?: Database["public"]['Enums']["edition_type"],"id"?: string,"image_url"?: string | null,"line_subtotal_paise"?: number,"order_id"?: string,"quantity"?: number,"tax_paise"?: number,"tax_rate_percent"?: number,"title"?: string,"unit_price_paise"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_items_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artwork_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artworks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"order_notes": {
                  Row: {
                    "author_id": string | null,"body": string,"created_at": string,"id": string,"order_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"body": string,"created_at"?: string,"id"?: string,"order_id": string
                  }
                  Update: {
                    "author_id"?: string | null,"body"?: string,"created_at"?: string,"id"?: string,"order_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_notes_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"order_status_history": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"is_customer_visible": boolean,"note": string | null,"order_id": string,"status": Database["public"]['Enums']["order_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"is_customer_visible"?: boolean,"note"?: string | null,"order_id": string,"status": Database["public"]['Enums']["order_status"]
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"is_customer_visible"?: boolean,"note"?: string | null,"order_id"?: string,"status"?: Database["public"]['Enums']["order_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_status_history_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"orders": {
                  Row: {
                    "access_token_hash": string | null,"attention_reason": string | null,"billing_address": NonNullable<Json>,"cancel_reason": string | null,"cancelled_at": string | null,"cod_fee_paise": number,"confirmed_at": string | null,"coupon_code": string | null,"coupon_id": string | null,"created_at": string,"currency": string,"customer_name": string,"customer_note": string | null,"delivered_at": string | null,"delivery_method": Database["public"]['Enums']["delivery_method"],"discount_paise": number,"email": string,"estimated_delivery_date": string | null,"gstin": string | null,"id": string,"idempotency_key": string,"needs_attention": boolean,"order_number": string,"payment_method": Database["public"]['Enums']["payment_method"],"payment_status": Database["public"]['Enums']["payment_status"],"phone": string,"placed_at": string,"prices_include_tax": boolean,"refunded_paise": number,"reservation_expires_at": string | null,"shipped_at": string | null,"shipping_address": NonNullable<Json>,"shipping_paise": number,"status": Database["public"]['Enums']["order_status"],"subtotal_paise": number,"tax_breakdown": NonNullable<Json>,"tax_paise": number,"total_paise": number,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "access_token_hash"?: string | null,"attention_reason"?: string | null,"billing_address": NonNullable<Json>,"cancel_reason"?: string | null,"cancelled_at"?: string | null,"cod_fee_paise"?: number,"confirmed_at"?: string | null,"coupon_code"?: string | null,"coupon_id"?: string | null,"created_at"?: string,"currency"?: string,"customer_name": string,"customer_note"?: string | null,"delivered_at"?: string | null,"delivery_method"?: Database["public"]['Enums']["delivery_method"],"discount_paise"?: number,"email": string,"estimated_delivery_date"?: string | null,"gstin"?: string | null,"id"?: string,"idempotency_key": string,"needs_attention"?: boolean,"order_number": string,"payment_method": Database["public"]['Enums']["payment_method"],"payment_status"?: Database["public"]['Enums']["payment_status"],"phone": string,"placed_at"?: string,"prices_include_tax"?: boolean,"refunded_paise"?: number,"reservation_expires_at"?: string | null,"shipped_at"?: string | null,"shipping_address": NonNullable<Json>,"shipping_paise"?: number,"status"?: Database["public"]['Enums']["order_status"],"subtotal_paise": number,"tax_breakdown"?: NonNullable<Json>,"tax_paise"?: number,"total_paise": number,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "access_token_hash"?: string | null,"attention_reason"?: string | null,"billing_address"?: NonNullable<Json>,"cancel_reason"?: string | null,"cancelled_at"?: string | null,"cod_fee_paise"?: number,"confirmed_at"?: string | null,"coupon_code"?: string | null,"coupon_id"?: string | null,"created_at"?: string,"currency"?: string,"customer_name"?: string,"customer_note"?: string | null,"delivered_at"?: string | null,"delivery_method"?: Database["public"]['Enums']["delivery_method"],"discount_paise"?: number,"email"?: string,"estimated_delivery_date"?: string | null,"gstin"?: string | null,"id"?: string,"idempotency_key"?: string,"needs_attention"?: boolean,"order_number"?: string,"payment_method"?: Database["public"]['Enums']["payment_method"],"payment_status"?: Database["public"]['Enums']["payment_status"],"phone"?: string,"placed_at"?: string,"prices_include_tax"?: boolean,"refunded_paise"?: number,"reservation_expires_at"?: string | null,"shipped_at"?: string | null,"shipping_address"?: NonNullable<Json>,"shipping_paise"?: number,"status"?: Database["public"]['Enums']["order_status"],"subtotal_paise"?: number,"tax_breakdown"?: NonNullable<Json>,"tax_paise"?: number,"total_paise"?: number,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_coupon_id_fkey"
      columns: ["coupon_id"]
isOneToOne: false
      referencedRelation: "coupons"
      referencedColumns: ["id"]
    }
                  ]
                },"payment_webhook_events": {
                  Row: {
                    "event_id": string,"event_type": string,"id": string,"payload": NonNullable<Json>,"processed_at": string | null,"processing_error": string | null,"provider": string,"received_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "event_id": string,"event_type": string,"id"?: string,"payload": NonNullable<Json>,"processed_at"?: string | null,"processing_error"?: string | null,"provider": string,"received_at"?: string
                  }
                  Update: {
                    "event_id"?: string,"event_type"?: string,"id"?: string,"payload"?: NonNullable<Json>,"processed_at"?: string | null,"processing_error"?: string | null,"provider"?: string,"received_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"payments": {
                  Row: {
                    "amount_paise": number,"captured_at": string | null,"created_at": string,"currency": string,"error_code": string | null,"error_description": string | null,"id": string,"method": string | null,"order_id": string,"provider": Database["public"]['Enums']["payment_method"],"provider_order_id": string | null,"provider_payment_id": string | null,"raw": Json | null,"signature_verified": boolean,"status": Database["public"]['Enums']["payment_record_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise": number,"captured_at"?: string | null,"created_at"?: string,"currency"?: string,"error_code"?: string | null,"error_description"?: string | null,"id"?: string,"method"?: string | null,"order_id": string,"provider": Database["public"]['Enums']["payment_method"],"provider_order_id"?: string | null,"provider_payment_id"?: string | null,"raw"?: Json | null,"signature_verified"?: boolean,"status"?: Database["public"]['Enums']["payment_record_status"],"updated_at"?: string
                  }
                  Update: {
                    "amount_paise"?: number,"captured_at"?: string | null,"created_at"?: string,"currency"?: string,"error_code"?: string | null,"error_description"?: string | null,"id"?: string,"method"?: string | null,"order_id"?: string,"provider"?: Database["public"]['Enums']["payment_method"],"provider_order_id"?: string | null,"provider_payment_id"?: string | null,"raw"?: Json | null,"signature_verified"?: boolean,"status"?: Database["public"]['Enums']["payment_record_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"platform_settings": {
                  Row: {
                    "is_public": boolean,"key": string,"updated_at": string,"updated_by": string | null,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "is_public"?: boolean,"key": string,"updated_at"?: string,"updated_by"?: string | null,"value": NonNullable<Json>
                  }
                  Update: {
                    "is_public"?: boolean,"key"?: string,"updated_at"?: string,"updated_by"?: string | null,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"blocked_reason": string | null,"created_at": string,"email": string | null,"full_name": string | null,"id": string,"is_blocked": boolean,"last_seen_at": string | null,"marketing_opt_in": boolean,"notify_order_updates": boolean,"notify_price_drops": boolean,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"blocked_reason"?: string | null,"created_at"?: string,"email"?: string | null,"full_name"?: string | null,"id": string,"is_blocked"?: boolean,"last_seen_at"?: string | null,"marketing_opt_in"?: boolean,"notify_order_updates"?: boolean,"notify_price_drops"?: boolean,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "avatar_url"?: string | null,"blocked_reason"?: string | null,"created_at"?: string,"email"?: string | null,"full_name"?: string | null,"id"?: string,"is_blocked"?: boolean,"last_seen_at"?: string | null,"marketing_opt_in"?: boolean,"notify_order_updates"?: boolean,"notify_price_drops"?: boolean,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"rate_limits": {
                  Row: {
                    "bucket_key": string,"hits": number,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bucket_key": string,"hits"?: number,"window_start": string
                  }
                  Update: {
                    "bucket_key"?: string,"hits"?: number,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"recently_viewed": {
                  Row: {
                    "artwork_id": string,"user_id": string,"viewed_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "artwork_id": string,"user_id": string,"viewed_at"?: string
                  }
                  Update: {
                    "artwork_id"?: string,"user_id"?: string,"viewed_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recently_viewed_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artwork_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recently_viewed_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artworks"
      referencedColumns: ["id"]
    }
                  ]
                },"refunds": {
                  Row: {
                    "amount_paise": number,"created_at": string,"error_description": string | null,"id": string,"initiated_by": string | null,"order_id": string,"payment_id": string | null,"processed_at": string | null,"provider_refund_id": string | null,"reason": string,"status": Database["public"]['Enums']["refund_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise": number,"created_at"?: string,"error_description"?: string | null,"id"?: string,"initiated_by"?: string | null,"order_id": string,"payment_id"?: string | null,"processed_at"?: string | null,"provider_refund_id"?: string | null,"reason": string,"status"?: Database["public"]['Enums']["refund_status"],"updated_at"?: string
                  }
                  Update: {
                    "amount_paise"?: number,"created_at"?: string,"error_description"?: string | null,"id"?: string,"initiated_by"?: string | null,"order_id"?: string,"payment_id"?: string | null,"processed_at"?: string | null,"provider_refund_id"?: string | null,"reason"?: string,"status"?: Database["public"]['Enums']["refund_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "refunds_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "refunds_payment_id_fkey"
      columns: ["payment_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["id"]
    }
                  ]
                },"reviews": {
                  Row: {
                    "artwork_id": string,"body": string,"created_at": string,"id": string,"image_urls": (string)[],"is_verified_purchase": boolean,"moderated_at": string | null,"moderated_by": string | null,"moderation_note": string | null,"order_item_id": string | null,"rating": number,"status": Database["public"]['Enums']["review_status"],"title": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "artwork_id": string,"body": string,"created_at"?: string,"id"?: string,"image_urls"?: (string)[],"is_verified_purchase"?: boolean,"moderated_at"?: string | null,"moderated_by"?: string | null,"moderation_note"?: string | null,"order_item_id"?: string | null,"rating": number,"status"?: Database["public"]['Enums']["review_status"],"title"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "artwork_id"?: string,"body"?: string,"created_at"?: string,"id"?: string,"image_urls"?: (string)[],"is_verified_purchase"?: boolean,"moderated_at"?: string | null,"moderated_by"?: string | null,"moderation_note"?: string | null,"order_item_id"?: string | null,"rating"?: number,"status"?: Database["public"]['Enums']["review_status"],"title"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artwork_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artworks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_order_item_id_fkey"
      columns: ["order_item_id"]
isOneToOne: false
      referencedRelation: "order_items"
      referencedColumns: ["id"]
    }
                  ]
                },"search_queries": {
                  Row: {
                    "last_searched_at": string,"query": string,"result_count": number,"search_count": number
                  }
                  ComputedFields: never
                  Insert: {
                    "last_searched_at"?: string,"query": string,"result_count"?: number,"search_count"?: number
                  }
                  Update: {
                    "last_searched_at"?: string,"query"?: string,"result_count"?: number,"search_count"?: number
                  }
                  Relationships: [
                    
                  ]
                },"shipments": {
                  Row: {
                    "courier_name": string | null,"created_at": string,"delivered_at": string | null,"estimated_delivery_date": string | null,"events": NonNullable<Json>,"id": string,"last_synced_at": string | null,"order_id": string,"provider": string,"provider_order_id": string | null,"provider_shipment_id": string | null,"shipped_at": string | null,"status": Database["public"]['Enums']["shipment_status"],"tracking_number": string | null,"tracking_url": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "courier_name"?: string | null,"created_at"?: string,"delivered_at"?: string | null,"estimated_delivery_date"?: string | null,"events"?: NonNullable<Json>,"id"?: string,"last_synced_at"?: string | null,"order_id": string,"provider"?: string,"provider_order_id"?: string | null,"provider_shipment_id"?: string | null,"shipped_at"?: string | null,"status"?: Database["public"]['Enums']["shipment_status"],"tracking_number"?: string | null,"tracking_url"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "courier_name"?: string | null,"created_at"?: string,"delivered_at"?: string | null,"estimated_delivery_date"?: string | null,"events"?: NonNullable<Json>,"id"?: string,"last_synced_at"?: string | null,"order_id"?: string,"provider"?: string,"provider_order_id"?: string | null,"provider_shipment_id"?: string | null,"shipped_at"?: string | null,"status"?: Database["public"]['Enums']["shipment_status"],"tracking_number"?: string | null,"tracking_url"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shipments_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"static_pages": {
                  Row: {
                    "body_markdown": string,"created_at": string,"id": string,"is_published": boolean,"seo_description": string | null,"seo_title": string | null,"slug": string,"summary": string | null,"title": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body_markdown"?: string,"created_at"?: string,"id"?: string,"is_published"?: boolean,"seo_description"?: string | null,"seo_title"?: string | null,"slug": string,"summary"?: string | null,"title": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "body_markdown"?: string,"created_at"?: string,"id"?: string,"is_published"?: boolean,"seo_description"?: string | null,"seo_title"?: string | null,"slug"?: string,"summary"?: string | null,"title"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"subcategories": {
                  Row: {
                    "category_id": string,"created_at": string,"description": string | null,"id": string,"image_url": string | null,"is_active": boolean,"name": string,"slug": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"created_at"?: string,"description"?: string | null,"id"?: string,"image_url"?: string | null,"is_active"?: boolean,"name": string,"slug": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "category_id"?: string,"created_at"?: string,"description"?: string | null,"id"?: string,"image_url"?: string | null,"is_active"?: boolean,"name"?: string,"slug"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subcategories_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                },"support_messages": {
                  Row: {
                    "author_id": string | null,"body": string,"created_at": string,"id": string,"is_staff": boolean,"ticket_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"body": string,"created_at"?: string,"id"?: string,"is_staff"?: boolean,"ticket_id": string
                  }
                  Update: {
                    "author_id"?: string | null,"body"?: string,"created_at"?: string,"id"?: string,"is_staff"?: boolean,"ticket_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "support_messages_ticket_id_fkey"
      columns: ["ticket_id"]
isOneToOne: false
      referencedRelation: "support_tickets"
      referencedColumns: ["id"]
    }
                  ]
                },"support_tickets": {
                  Row: {
                    "category": string,"created_at": string,"id": string,"last_message_at": string,"order_id": string | null,"status": Database["public"]['Enums']["ticket_status"],"subject": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category"?: string,"created_at"?: string,"id"?: string,"last_message_at"?: string,"order_id"?: string | null,"status"?: Database["public"]['Enums']["ticket_status"],"subject": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "category"?: string,"created_at"?: string,"id"?: string,"last_message_at"?: string,"order_id"?: string | null,"status"?: Database["public"]['Enums']["ticket_status"],"subject"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "support_tickets_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"taxonomy_terms": {
                  Row: {
                    "created_at": string,"description": string | null,"hex_color": string | null,"id": string,"image_url": string | null,"is_active": boolean,"kind": Database["public"]['Enums']["term_kind"],"name": string,"slug": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string | null,"hex_color"?: string | null,"id"?: string,"image_url"?: string | null,"is_active"?: boolean,"kind": Database["public"]['Enums']["term_kind"],"name": string,"slug": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string | null,"hex_color"?: string | null,"id"?: string,"image_url"?: string | null,"is_active"?: boolean,"kind"?: Database["public"]['Enums']["term_kind"],"name"?: string,"slug"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"testimonials": {
                  Row: {
                    "artwork_id": string | null,"author_location": string | null,"author_name": string,"avatar_url": string | null,"created_at": string,"id": string,"is_active": boolean,"quote": string,"rating": number | null,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "artwork_id"?: string | null,"author_location"?: string | null,"author_name": string,"avatar_url"?: string | null,"created_at"?: string,"id"?: string,"is_active"?: boolean,"quote": string,"rating"?: number | null,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "artwork_id"?: string | null,"author_location"?: string | null,"author_name"?: string,"avatar_url"?: string | null,"created_at"?: string,"id"?: string,"is_active"?: boolean,"quote"?: string,"rating"?: number | null,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "testimonials_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artwork_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "testimonials_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artworks"
      referencedColumns: ["id"]
    }
                  ]
                },"user_roles": {
                  Row: {
                    "created_at": string,"granted_by": string | null,"role": Database["public"]['Enums']["app_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"granted_by"?: string | null,"role": Database["public"]['Enums']["app_role"],"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"granted_by"?: string | null,"role"?: Database["public"]['Enums']["app_role"],"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"wishlist_items": {
                  Row: {
                    "added_at": string,"artwork_id": string,"notify_on_change": boolean,"price_at_add_paise": number | null,"wishlist_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_at"?: string,"artwork_id": string,"notify_on_change"?: boolean,"price_at_add_paise"?: number | null,"wishlist_id": string
                  }
                  Update: {
                    "added_at"?: string,"artwork_id"?: string,"notify_on_change"?: boolean,"price_at_add_paise"?: number | null,"wishlist_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "wishlist_items_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artwork_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "wishlist_items_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artworks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "wishlist_items_wishlist_id_fkey"
      columns: ["wishlist_id"]
isOneToOne: false
      referencedRelation: "wishlists"
      referencedColumns: ["id"]
    }
                  ]
                },"wishlists": {
                  Row: {
                    "created_at": string,"id": string,"is_public": boolean,"share_token": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_public"?: boolean,"share_token"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_public"?: boolean,"share_token"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "artwork_cards": {
                  Row: {
                    "attribute_term_ids": (string)[],"avg_rating": number,"category_id": string,"category_name": string,"category_slug": string,"created_at": string,"depth_cm": number | null,"edition_type": Database["public"]['Enums']["edition_type"],"effective_price_paise": number | null,"height_cm": number,"id": string,"image_alt": string | null,"image_height": number | null,"image_url": string | null,"image_width": number | null,"is_bestseller": boolean,"is_featured": boolean,"is_framed": boolean,"is_trending": boolean,"material": string | null,"medium_name": string | null,"orientation": Database["public"]['Enums']["orientation"],"price_paise": number,"published_at": string | null,"review_count": number,"sale_price_paise": number | null,"sales_count": number,"search_document": unknown,"secondary_image_url": string | null,"size_class": string | null,"slug": string,"status": Database["public"]['Enums']["artwork_status"],"stock_quantity": number,"subcategory_id": string | null,"title": string,"view_count": number,"width_cm": number,"wishlist_count": number,"year_created": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "artworks_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "artworks_subcategory_id_fkey"
      columns: ["subcategory_id"]
isOneToOne: false
      referencedRelation: "subcategories"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "admin_category_sales":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "category_name": string,"revenue_paise": number,"units": number
            }[]
                           },
"admin_customers":
{ Args: { "p_filter"?: string,"p_limit"?: number,"p_offset"?: number,"p_query"?: string }; Returns: {
              "created_at": string,"email": string,"full_name": string,"id": string,"is_blocked": boolean,"last_order_at": string,"lifetime_paise": number,"order_count": number,"phone": string,"total_count": number
            }[]
                           },
"admin_overview":
{ Args: { "p_from": string,"p_to": string }; Returns: Json
                           },
"admin_report_kpis":
{ Args: { "p_from": string,"p_to": string }; Returns: Json
                           },
"admin_sales_series":
{ Args: { "p_from": string,"p_grain"?: string,"p_to": string }; Returns: {
              "bucket": string,"new_customers": number,"orders": number,"revenue_paise": number
            }[]
                           },
"admin_top_artworks":
{ Args: { "p_from": string,"p_limit"?: number,"p_to": string }; Returns: {
              "artwork_id": string,"revenue_paise": number,"title": string,"units": number
            }[]
                           },
"apply_refund":
{ Args: { "p_provider_refund_id": string,"p_refund_id": string }; Returns: string
                           },
"cancel_order":
{ Args: { "p_actor": string,"p_by_customer"?: boolean,"p_order_id": string,"p_reason": string }; Returns: undefined
                           },
"check_rate_limit":
{ Args: { "p_key": string,"p_limit": number,"p_window_seconds": number }; Returns: boolean
                           },
"confirm_order_payment":
{ Args: { "p_amount_paise": number,"p_method"?: string,"p_order_id": string,"p_provider": Database["public"]['Enums']["payment_method"],"p_provider_order_id": string,"p_provider_payment_id": string,"p_raw"?: Json }; Returns: string
                           },
"expire_pending_orders":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"has_role":
{ Args: { "_role": Database["public"]['Enums']["app_role"] }; Returns: boolean
                           },
"increment_artwork_view":
{ Args: { "p_artwork_id": string }; Returns: undefined
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_staff":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_trusted_context":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"place_order":
{ Args: { "p": Json }; Returns: Json
                           },
"prefix_tsquery":
{ Args: { "p_text": string }; Returns: unknown
                           },
"record_payment_failure":
{ Args: { "p_error_code": string,"p_error_description": string,"p_order_id": string,"p_provider_order_id": string,"p_provider_payment_id": string,"p_raw"?: Json }; Returns: undefined
                           },
"record_search":
{ Args: { "p_query": string,"p_result_count": number }; Returns: undefined
                           },
"release_order_reservation":
{ Args: { "p_actor"?: string,"p_new_status": Database["public"]['Enums']["order_status"],"p_order_id": string,"p_reason": string }; Returns: undefined
                           },
"search_artworks":
{ Args: { "p_available_only"?: boolean,"p_category_slug"?: string,"p_collection_slug"?: string,"p_color_slugs"?: (string)[],"p_edition_types"?: (Database["public"]['Enums']["edition_type"])[],"p_exclude_ids"?: (string)[],"p_featured_only"?: boolean,"p_framed"?: boolean,"p_limit"?: number,"p_max_price_paise"?: number,"p_medium_slugs"?: (string)[],"p_min_price_paise"?: number,"p_new_arrivals"?: boolean,"p_offset"?: number,"p_orientations"?: (Database["public"]['Enums']["orientation"])[],"p_query"?: string,"p_sizes"?: (string)[],"p_sort"?: string,"p_style_slugs"?: (string)[],"p_subcategory_slug"?: string,"p_subject_slugs"?: (string)[] }; Returns: {
              "avg_rating": number,"category_name": string,"category_slug": string,"edition_type": Database["public"]['Enums']["edition_type"],"effective_price_paise": number,"height_cm": number,"id": string,"image_alt": string,"image_height": number,"image_url": string,"image_width": number,"is_bestseller": boolean,"is_featured": boolean,"is_framed": boolean,"material": string,"medium_name": string,"orientation": Database["public"]['Enums']["orientation"],"price_paise": number,"published_at": string,"review_count": number,"sale_price_paise": number,"secondary_image_url": string,"size_class": string,"slug": string,"stock_quantity": number,"title": string,"total_count": number,"width_cm": number,"year_created": number
            }[]
                           },
"search_suggestions":
{ Args: { "p_limit"?: number,"p_query": string }; Returns: Json
                           },
"slugify":
{ Args: { "value": string }; Returns: string
                           },
"unique_slug":
{ Args: { "p_base": string,"p_table": string }; Returns: string
                           },
"update_order_status":
{ Args: { "p_actor": string,"p_customer_visible"?: boolean,"p_note": string,"p_order_id": string,"p_status": Database["public"]['Enums']["order_status"] }; Returns: undefined
                           }
          }
          Enums: {
            "advisory_status": "new"|"assigned"|"in_progress"|"responded"|"closed","app_role": "admin"|"staff"|"advisor","artwork_status": "draft"|"published"|"unpublished"|"archived","content_status": "draft"|"published","coupon_type": "percentage"|"fixed","delivery_method": "standard"|"express","edition_type": "original"|"limited_edition"|"open_edition","inquiry_status": "new"|"in_progress"|"closed","inquiry_type": "contact"|"artwork"|"advisor","order_status": "pending_payment"|"confirmed"|"processing"|"packed"|"shipped"|"out_for_delivery"|"delivered"|"cancelled"|"returned"|"payment_failed"|"expired","orientation": "portrait"|"landscape"|"square"|"panoramic","payment_method": "razorpay"|"cod"|"test","payment_record_status": "created"|"authorized"|"captured"|"failed"|"refunded","payment_status": "unpaid"|"pending"|"paid"|"failed"|"refunded"|"partially_refunded","refund_status": "pending"|"processed"|"failed","review_status": "pending"|"approved"|"rejected","shipment_status": "pending"|"created"|"picked_up"|"in_transit"|"out_for_delivery"|"delivered"|"returned"|"cancelled","subscriber_status": "subscribed"|"unsubscribed","term_kind": "style"|"medium"|"subject"|"color","ticket_status": "open"|"awaiting_customer"|"resolved"|"closed"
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
            "advisory_status": ["new", "assigned", "in_progress", "responded", "closed"],"app_role": ["admin", "staff", "advisor"],"artwork_status": ["draft", "published", "unpublished", "archived"],"content_status": ["draft", "published"],"coupon_type": ["percentage", "fixed"],"delivery_method": ["standard", "express"],"edition_type": ["original", "limited_edition", "open_edition"],"inquiry_status": ["new", "in_progress", "closed"],"inquiry_type": ["contact", "artwork", "advisor"],"order_status": ["pending_payment", "confirmed", "processing", "packed", "shipped", "out_for_delivery", "delivered", "cancelled", "returned", "payment_failed", "expired"],"orientation": ["portrait", "landscape", "square", "panoramic"],"payment_method": ["razorpay", "cod", "test"],"payment_record_status": ["created", "authorized", "captured", "failed", "refunded"],"payment_status": ["unpaid", "pending", "paid", "failed", "refunded", "partially_refunded"],"refund_status": ["pending", "processed", "failed"],"review_status": ["pending", "approved", "rejected"],"shipment_status": ["pending", "created", "picked_up", "in_transit", "out_for_delivery", "delivered", "returned", "cancelled"],"subscriber_status": ["subscribed", "unsubscribed"],"term_kind": ["style", "medium", "subject", "color"],"ticket_status": ["open", "awaiting_customer", "resolved", "closed"]
          }
        }
} as const
