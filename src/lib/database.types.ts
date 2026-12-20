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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      project_plans: {
        Row: {
          user_id: string
          plan: string
          student_status: string
          school: string
          school_email: string | null
          school_token: string | null
          school_token_expires_at: string | null
          note: string
          verified_at: string | null
          verified_by: string | null
          updated_at: string
        }
        Insert: {
          user_id: string
          plan?: string
          student_status?: string
          school?: string
          school_email?: string | null
          school_token?: string | null
          school_token_expires_at?: string | null
          note?: string
          verified_at?: string | null
          verified_by?: string | null
          updated_at?: string
        }
        Update: {
          user_id?: string
          plan?: string
          student_status?: string
          school?: string
          school_email?: string | null
          school_token?: string | null
          school_token_expires_at?: string | null
          note?: string
          verified_at?: string | null
          verified_by?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      search_history: {
        Row: { created_at: string; id: number; query: string; results: number; user_id: string }
        Insert: { created_at?: string; id?: never; query: string; results?: number; user_id: string }
        Update: { created_at?: string; id?: never; query?: string; results?: number; user_id?: string }
        Relationships: []
      }
      search_misses: {
        Row: { created_at: string; filters: Json; id: number; query: string; user_id: string | null }
        Insert: { created_at?: string; filters?: Json; id?: never; query: string; user_id?: string | null }
        Update: { created_at?: string; filters?: Json; id?: never; query?: string; user_id?: string | null }
        Relationships: []
      }
      course_outcomes: {
        Row: { added_by: string | null; consent: string; consent_at: string | null; course_id: string; created_at: string; description: string; hidden: boolean; id: string; images: string[]; kind: string; quote: string; student_id: string | null; title: string; url: string }
        Insert: { added_by?: string | null; consent?: string; consent_at?: string | null; course_id: string; created_at?: string; description?: string; hidden?: boolean; id?: string; images?: string[]; kind: string; quote?: string; student_id?: string | null; title: string; url?: string }
        Update: { added_by?: string | null; consent?: string; consent_at?: string | null; course_id?: string; created_at?: string; description?: string; hidden?: boolean; id?: string; images?: string[]; kind?: string; quote?: string; student_id?: string | null; title?: string; url?: string }
        Relationships: [
          { foreignKeyName: "course_outcomes_course_id_fkey"; columns: ["course_id"]; isOneToOne: false; referencedRelation: "courses"; referencedColumns: ["id"] },
        ]
      }
      campus_follows: {
        Row: { created_at: string; followee_id: string; follower_id: string }
        Insert: { created_at?: string; followee_id: string; follower_id: string }
        Update: { created_at?: string; followee_id?: string; follower_id?: string }
        Relationships: []
      }
      event_attendees: {
        Row: { created_at: string; event_id: string; user_id: string }
        Insert: { created_at?: string; event_id: string; user_id: string }
        Update: { created_at?: string; event_id?: string; user_id?: string }
        Relationships: []
      }
      events: {
        Row: {
          capacity: number | null
          city: string | null
          community_id: string | null
          country: string | null
          cover_url: string | null
          created_at: string
          created_by: string | null
          description: string
          ends_at: string | null
          id: string
          join_url: string | null
          mode: string
          starts_at: string
          status: string
          title: string
          updated_at: string
          venue: string | null
        }
        Insert: {
          capacity?: number | null
          city?: string | null
          community_id?: string | null
          country?: string | null
          cover_url?: string | null
          created_at?: string
          created_by?: string | null
          description?: string
          ends_at?: string | null
          id?: string
          join_url?: string | null
          mode?: string
          starts_at: string
          status?: string
          title: string
          updated_at?: string
          venue?: string | null
        }
        Update: {
          capacity?: number | null
          city?: string | null
          community_id?: string | null
          country?: string | null
          cover_url?: string | null
          created_at?: string
          created_by?: string | null
          description?: string
          ends_at?: string | null
          id?: string
          join_url?: string | null
          mode?: string
          starts_at?: string
          status?: string
          title?: string
          updated_at?: string
          venue?: string | null
        }
        Relationships: []
      }
      project_submissions: {
        Row: {
          show_publicly: boolean
          created_at: string
          feedback: string | null
          id: string
          image_url: string | null
          link_url: string | null
          project_id: string
          reviewed_at: string | null
          status: string
          summary: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          show_publicly?: boolean
          created_at?: string
          feedback?: string | null
          id?: string
          image_url?: string | null
          link_url?: string | null
          project_id: string
          reviewed_at?: string | null
          status?: string
          summary?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          show_publicly?: boolean
          created_at?: string
          feedback?: string | null
          id?: string
          image_url?: string | null
          link_url?: string | null
          project_id?: string
          reviewed_at?: string | null
          status?: string
          summary?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      projects: {
        Row: {
          author_id: string
          brief: string
          course_id: string | null
          created_at: string
          due_at: string | null
          id: string
          level: string
          skills: string[]
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          author_id: string
          brief?: string
          course_id?: string | null
          created_at?: string
          due_at?: string | null
          id?: string
          level?: string
          skills?: string[]
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          brief?: string
          course_id?: string | null
          created_at?: string
          due_at?: string | null
          id?: string
          level?: string
          skills?: string[]
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      activity_events: {
        Row: {
          course_id: string | null
          created_at: string
          id: number
          meta: Json
          path: string | null
          type: string
          user_id: string | null
        }
        Insert: {
          course_id?: string | null
          created_at?: string
          id?: never
          meta?: Json
          path?: string | null
          type: string
          user_id?: string | null
        }
        Update: {
          course_id?: string | null
          created_at?: string
          id?: never
          meta?: Json
          path?: string | null
          type?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_events_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: number
          meta: Json
          target_id: string | null
          target_type: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: never
          meta?: Json
          target_id?: string | null
          target_type?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: never
          meta?: Json
          target_id?: string | null
          target_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_audit_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_messages: {
        Row: {
          content: string
          course_id: string | null
          created_at: string
          feature: string
          id: number
          lesson_id: string | null
          role: string
          user_id: string
        }
        Insert: {
          content: string
          course_id?: string | null
          created_at?: string
          feature: string
          id?: never
          lesson_id?: string | null
          role: string
          user_id: string
        }
        Update: {
          content?: string
          course_id?: string | null
          created_at?: string
          feature?: string
          id?: never
          lesson_id?: string | null
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_messages_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_messages_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback: {
        Row: {
          client_id: string | null
          created_at: string
          email: string | null
          id: string
          ip_hash: string | null
          kind: string
          message: string
          page: string | null
          rating: number | null
          source: string
          status: string
          user_id: string | null
        }
        Insert: {
          client_id?: string | null
          created_at?: string
          email?: string | null
          id?: string
          ip_hash?: string | null
          kind?: string
          message: string
          page?: string | null
          rating?: number | null
          source?: string
          status?: string
          user_id?: string | null
        }
        Update: {
          client_id?: string | null
          created_at?: string
          email?: string | null
          id?: string
          ip_hash?: string | null
          kind?: string
          message?: string
          page?: string | null
          rating?: number | null
          source?: string
          status?: string
          user_id?: string | null
        }
        Relationships: []
      }
      announcements: {
        Row: {
          author_id: string | null
          body: string
          course_id: string | null
          cover_image_url: string | null
          cover_video_url: string | null
          created_at: string
          emailed_at: string | null
          id: string
          pinned: boolean
          scheduled_at: string | null
          status: Database["public"]["Enums"]["announcement_status"]
          title: string
          updated_at: string
        }
        Insert: {
          author_id?: string | null
          body?: string
          course_id?: string | null
          cover_image_url?: string | null
          cover_video_url?: string | null
          created_at?: string
          emailed_at?: string | null
          id?: string
          pinned?: boolean
          scheduled_at?: string | null
          status?: Database["public"]["Enums"]["announcement_status"]
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          body?: string
          course_id?: string | null
          cover_image_url?: string | null
          cover_video_url?: string | null
          created_at?: string
          emailed_at?: string | null
          id?: string
          pinned?: boolean
          scheduled_at?: string | null
          status?: Database["public"]["Enums"]["announcement_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_details: {
        Row: {
          address: string | null
          city: string | null
          company: string | null
          country: string | null
          name: string | null
          receipt_email: string | null
          tax_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          address?: string | null
          city?: string | null
          company?: string | null
          country?: string | null
          name?: string | null
          receipt_email?: string | null
          tax_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string | null
          city?: string | null
          company?: string | null
          country?: string | null
          name?: string | null
          receipt_email?: string | null
          tax_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_details_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_categories: {
        Row: {
          created_at: string
          id: string
          name: string
          parent_id: string | null
          slug: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          parent_id?: string | null
          slug: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          parent_id?: string | null
          slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "blog_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_comments: {
        Row: {
          admin_reply: string | null
          approved: boolean
          author_email: string | null
          author_name: string
          content: string
          created_at: string
          id: string
          post_id: string
          replied_at: string | null
          user_id: string | null
        }
        Insert: {
          admin_reply?: string | null
          approved?: boolean
          author_email?: string | null
          author_name: string
          content: string
          created_at?: string
          id?: string
          post_id: string
          replied_at?: string | null
          user_id?: string | null
        }
        Update: {
          admin_reply?: string | null
          approved?: boolean
          author_email?: string | null
          author_name?: string
          content?: string
          created_at?: string
          id?: string
          post_id?: string
          replied_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "blog_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_curated: {
        Row: {
          cover_url: string | null
          created_at: string
          excerpt: string | null
          id: string
          published: boolean
          source_name: string
          title: string
          url: string
        }
        Insert: {
          cover_url?: string | null
          created_at?: string
          excerpt?: string | null
          id?: string
          published?: boolean
          source_name: string
          title: string
          url: string
        }
        Update: {
          cover_url?: string | null
          created_at?: string
          excerpt?: string | null
          id?: string
          published?: boolean
          source_name?: string
          title?: string
          url?: string
        }
        Relationships: []
      }
      blog_likes: {
        Row: {
          created_at: string
          fingerprint: string
          post_id: string
        }
        Insert: {
          created_at?: string
          fingerprint: string
          post_id: string
        }
        Update: {
          created_at?: string
          fingerprint?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_post_categories: {
        Row: {
          category_id: string
          post_id: string
        }
        Insert: {
          category_id: string
          post_id: string
        }
        Update: {
          category_id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_post_categories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "blog_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_post_categories_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_post_views: {
        Row: {
          country: string | null
          created_at: string
          id: number
          post_id: string
          read_seconds: number | null
        }
        Insert: {
          country?: string | null
          created_at?: string
          id?: never
          post_id: string
          read_seconds?: number | null
        }
        Update: {
          country?: string | null
          created_at?: string
          id?: never
          post_id?: string
          read_seconds?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "blog_post_views_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_posts: {
        Row: {
          author_id: string | null
          content: string | null
          cover_url: string | null
          created_at: string
          excerpt: string | null
          featured: boolean
          focus_keyword: string | null
          id: string
          meta_description: string | null
          meta_title: string | null
          published_at: string | null
          slug: string
          status: Database["public"]["Enums"]["post_status"]
          tags: string[]
          title: string
          updated_at: string
        }
        Insert: {
          author_id?: string | null
          content?: string | null
          cover_url?: string | null
          created_at?: string
          excerpt?: string | null
          featured?: boolean
          focus_keyword?: string | null
          id?: string
          meta_description?: string | null
          meta_title?: string | null
          published_at?: string | null
          slug: string
          status?: Database["public"]["Enums"]["post_status"]
          tags?: string[]
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          content?: string | null
          cover_url?: string | null
          created_at?: string
          excerpt?: string | null
          featured?: boolean
          focus_keyword?: string | null
          id?: string
          meta_description?: string | null
          meta_title?: string | null
          published_at?: string | null
          slug?: string
          status?: Database["public"]["Enums"]["post_status"]
          tags?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bundle_items: {
        Row: {
          bundle_id: string
          course_id: string | null
          id: string
          position: number
          product_id: string | null
        }
        Insert: {
          bundle_id: string
          course_id?: string | null
          id?: string
          position?: number
          product_id?: string | null
        }
        Update: {
          bundle_id?: string
          course_id?: string | null
          id?: string
          position?: number
          product_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bundle_items_bundle_id_fkey"
            columns: ["bundle_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bundle_items_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bundle_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      campus_answer_votes: {
        Row: {
          comment_id: string
          created_at: string
          user_id: string
        }
        Insert: {
          comment_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campus_answer_votes_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "campus_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campus_answer_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      campus_comments: {
        Row: {
          answer_label: string | null
          observed_on: string | null
          observed_place: string | null
          source_url: string | null
          useful_count: number
          author_id: string
          body: string
          created_at: string
          hidden: boolean
          id: string
          parent_id: string | null
          post_id: string
        }
        Insert: {
          answer_label?: string | null
          observed_on?: string | null
          observed_place?: string | null
          source_url?: string | null
          useful_count?: number
          author_id: string
          body: string
          created_at?: string
          hidden?: boolean
          id?: string
          parent_id?: string | null
          post_id: string
        }
        Update: {
          answer_label?: string | null
          observed_on?: string | null
          observed_place?: string | null
          source_url?: string | null
          useful_count?: number
          author_id?: string
          body?: string
          created_at?: string
          hidden?: boolean
          id?: string
          parent_id?: string | null
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campus_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campus_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "campus_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campus_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "campus_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      campus_likes: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campus_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "campus_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campus_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      campus_poll_options: {
        Row: {
          id: string
          label: string
          position: number
          post_id: string
          vote_count: number
        }
        Insert: {
          id?: string
          label: string
          position: number
          post_id: string
          vote_count?: number
        }
        Update: {
          id?: string
          label?: string
          position?: number
          post_id?: string
          vote_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "campus_poll_options_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "campus_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      campus_poll_votes: {
        Row: {
          created_at: string
          option_id: string
          post_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          option_id: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          option_id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campus_poll_votes_option_id_fkey"
            columns: ["option_id"]
            isOneToOne: false
            referencedRelation: "campus_poll_options"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campus_poll_votes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "campus_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campus_poll_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      campus_team_links: {
        Row: {
          added_by: string | null
          created_at: string
          id: string
          team_id: string
          title: string
          url: string
        }
        Insert: {
          added_by?: string | null
          created_at?: string
          id?: string
          team_id: string
          title: string
          url: string
        }
        Update: {
          added_by?: string | null
          created_at?: string
          id?: string
          team_id?: string
          title?: string
          url?: string
        }
        Relationships: []
      }
      campus_team_members: {
        Row: {
          terms_accepted_at: string | null
          left_at: string | null
          contribution: string
          created_at: string
          joined_at: string | null
          message: string
          role: string
          status: string
          team_id: string
          user_id: string
        }
        Insert: {
          terms_accepted_at?: string | null
          left_at?: string | null
          contribution?: string
          created_at?: string
          joined_at?: string | null
          message?: string
          role?: string
          status?: string
          team_id: string
          user_id: string
        }
        Update: {
          terms_accepted_at?: string | null
          left_at?: string | null
          contribution?: string
          created_at?: string
          joined_at?: string | null
          message?: string
          role?: string
          status?: string
          team_id?: string
          user_id?: string
        }
        Relationships: []
      }
      campus_team_posts: {
        Row: {
          author_id: string
          body: string
          created_at: string
          hidden: boolean
          id: string
          team_id: string
        }
        Insert: {
          author_id: string
          body: string
          created_at?: string
          hidden?: boolean
          id?: string
          team_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          hidden?: boolean
          id?: string
          team_id?: string
        }
        Relationships: []
      }
      campus_team_tasks: {
        Row: {
          assignee_id: string | null
          created_at: string
          created_by: string | null
          done: boolean
          done_at: string | null
          done_by: string | null
          id: string
          team_id: string
          title: string
        }
        Insert: {
          assignee_id?: string | null
          created_at?: string
          created_by?: string | null
          done?: boolean
          done_at?: string | null
          done_by?: string | null
          id?: string
          team_id: string
          title: string
        }
        Update: {
          assignee_id?: string | null
          created_at?: string
          created_by?: string | null
          done?: boolean
          done_at?: string | null
          done_by?: string | null
          id?: string
          team_id?: string
          title?: string
        }
        Relationships: []
      }
      case_studies: {
        Row: {
          anonymous: boolean
          assumptions: string
          author_id: string
          channels: string
          city: string
          cost_max: number | null
          cost_min: number | null
          country: string
          created_at: string
          currency: string
          failures: string
          hidden: boolean
          id: string
          lessons: string
          search_tsv: unknown
          sector: string
          sponsor_name: string
          sponsored: boolean
          stage: string
          suppliers: string
          summary: string
          title: string
          tools: string
          updated_at: string
        }
        Insert: {
          anonymous?: boolean
          assumptions?: string
          author_id: string
          channels?: string
          city?: string
          cost_max?: number | null
          cost_min?: number | null
          country?: string
          created_at?: string
          currency?: string
          failures?: string
          hidden?: boolean
          id?: string
          lessons?: string
          sector?: string
          sponsor_name?: string
          sponsored?: boolean
          stage?: string
          suppliers?: string
          summary?: string
          title: string
          tools?: string
          updated_at?: string
        }
        Update: {
          anonymous?: boolean
          assumptions?: string
          author_id?: string
          channels?: string
          city?: string
          cost_max?: number | null
          cost_min?: number | null
          country?: string
          created_at?: string
          currency?: string
          failures?: string
          hidden?: boolean
          id?: string
          lessons?: string
          sector?: string
          sponsor_name?: string
          sponsored?: boolean
          stage?: string
          suppliers?: string
          summary?: string
          title?: string
          tools?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_studies_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      project_chat_reads: {
        Row: { team_id: string; user_id: string; last_read_at: string }
        Insert: { team_id: string; user_id: string; last_read_at?: string }
        Update: { team_id?: string; user_id?: string; last_read_at?: string }
        Relationships: []
      }
      project_messages: {
        Row: { id: string; team_id: string; author_id: string | null; body: string; files: Json; files_bytes: number; reactions: Json; hidden: boolean; edited_at: string | null; deleted_at: string | null; created_at: string }
        Insert: { id?: string; team_id: string; author_id?: string | null; body?: string; files?: Json; files_bytes?: number; reactions?: Json; hidden?: boolean; edited_at?: string | null; deleted_at?: string | null; created_at?: string }
        Update: { id?: string; team_id?: string; author_id?: string | null; body?: string; files?: Json; files_bytes?: number; reactions?: Json; hidden?: boolean; edited_at?: string | null; deleted_at?: string | null; created_at?: string }
        Relationships: []
      }
      project_notes: {
        Row: { id: string; team_id: string; author_id: string | null; title: string; body: string; pinned: boolean; private: boolean; milestone_id: string | null; hidden: boolean; updated_by: string | null; created_at: string; updated_at: string }
        Insert: { id?: string; team_id: string; author_id?: string | null; title?: string; body?: string; pinned?: boolean; private?: boolean; milestone_id?: string | null; hidden?: boolean; updated_by?: string | null; created_at?: string; updated_at?: string }
        Update: { id?: string; team_id?: string; author_id?: string | null; title?: string; body?: string; pinned?: boolean; private?: boolean; milestone_id?: string | null; hidden?: boolean; updated_by?: string | null; created_at?: string; updated_at?: string }
        Relationships: []
      }
      project_vault_items: {
        Row: { id: string; team_id: string; kind: string; label: string; url: string; username: string; secret_enc: string; note: string; file_key: string | null; file_name: string | null; file_size: number | null; created_by: string | null; updated_by: string | null; created_at: string; updated_at: string }
        Insert: { id?: string; team_id: string; kind: string; label: string; url?: string; username?: string; secret_enc?: string; note?: string; file_key?: string | null; file_name?: string | null; file_size?: number | null; created_by?: string | null; updated_by?: string | null; created_at?: string; updated_at?: string }
        Update: { id?: string; team_id?: string; kind?: string; label?: string; url?: string; username?: string; secret_enc?: string; note?: string; file_key?: string | null; file_name?: string | null; file_size?: number | null; created_by?: string | null; updated_by?: string | null; created_at?: string; updated_at?: string }
        Relationships: []
      }
      project_vault_log: {
        Row: { id: string; team_id: string; item_id: string | null; item_label: string; user_id: string | null; action: string; created_at: string }
        Insert: { id?: string; team_id: string; item_id?: string | null; item_label?: string; user_id?: string | null; action: string; created_at?: string }
        Update: { id?: string; team_id?: string; item_id?: string | null; item_label?: string; user_id?: string | null; action?: string; created_at?: string }
        Relationships: []
      }
      campus_team_milestones: {
        Row: { created_at: string; created_by: string | null; done_at: string | null; due_on: string | null; id: string; status: string; team_id: string; title: string }
        Insert: { created_at?: string; created_by?: string | null; done_at?: string | null; due_on?: string | null; id?: string; status?: string; team_id: string; title: string }
        Update: { created_at?: string; created_by?: string | null; done_at?: string | null; due_on?: string | null; id?: string; status?: string; team_id?: string; title?: string }
        Relationships: []
      }
      campus_team_invites: {
        Row: {
          id: string
          team_id: string
          email: string | null
          user_id: string | null
          role: string
          token: string
          invited_by: string | null
          status: string
          expires_at: string
          sent_count: number
          created_at: string
          decided_at: string | null
        }
        Insert: {
          id?: string
          team_id: string
          email?: string | null
          user_id?: string | null
          role?: string
          token: string
          invited_by?: string | null
          status?: string
          expires_at?: string
          sent_count?: number
          created_at?: string
          decided_at?: string | null
        }
        Update: {
          id?: string
          team_id?: string
          email?: string | null
          user_id?: string | null
          role?: string
          token?: string
          invited_by?: string | null
          status?: string
          expires_at?: string
          sent_count?: number
          created_at?: string
          decided_at?: string | null
        }
        Relationships: []
      }
      campus_teams: {
        Row: {
          about: Json
          about_updated_at: string | null
          about_updated_by: string | null
          visibility: string
          project_type: string
          cover_url: string | null
          invite_token: string | null
          invite_link_on: boolean
          deliverable: string
          commitment: string
          rules: string
          join_mode: string
          terms_ownership: string
          terms_credit: string
          terms_payment: string
          outcome: string
          published_at: string | null
          from_post_id: string | null
          open_roles: number
          stage: string
          course_id: string | null
          created_at: string
          done_at: string | null
          goal: string
          hidden: boolean
          id: string
          kind: string
          looking_for: string
          max_members: number
          owner_id: string
          project_id: string | null
          skills: string[]
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          about?: Json
          about_updated_at?: string | null
          about_updated_by?: string | null
          visibility?: string
          project_type?: string
          cover_url?: string | null
          invite_token?: string | null
          invite_link_on?: boolean
          deliverable?: string
          commitment?: string
          rules?: string
          join_mode?: string
          terms_ownership?: string
          terms_credit?: string
          terms_payment?: string
          outcome?: string
          published_at?: string | null
          from_post_id?: string | null
          open_roles?: number
          stage?: string
          course_id?: string | null
          created_at?: string
          done_at?: string | null
          goal?: string
          hidden?: boolean
          id?: string
          kind?: string
          looking_for?: string
          max_members?: number
          owner_id: string
          project_id?: string | null
          skills?: string[]
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          about?: Json
          about_updated_at?: string | null
          about_updated_by?: string | null
          visibility?: string
          project_type?: string
          cover_url?: string | null
          invite_token?: string | null
          invite_link_on?: boolean
          deliverable?: string
          commitment?: string
          rules?: string
          join_mode?: string
          terms_ownership?: string
          terms_credit?: string
          terms_payment?: string
          outcome?: string
          published_at?: string | null
          from_post_id?: string | null
          open_roles?: number
          stage?: string
          course_id?: string | null
          created_at?: string
          done_at?: string | null
          goal?: string
          hidden?: boolean
          id?: string
          kind?: string
          looking_for?: string
          max_members?: number
          owner_id?: string
          project_id?: string | null
          skills?: string[]
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      campus_posts: {
        Row: {
          accepted_comment_id: string | null
          country: string | null
          topics: string[]
          author_id: string
          body: string
          comment_count: number
          created_at: string
          edited_at: string | null
          hashtags: string[]
          hidden: boolean
          id: string
          image_url: string | null
          job: Json | null
          kind: string
          like_count: number
          link: Json | null
          poll_ends_at: string | null
          poll_multiple: boolean
          quote_count: number
          quoted_post_id: string | null
          repost_count: number
          thread: string[]
          repost_of: string | null
          video_url: string | null
        }
        Insert: {
          accepted_comment_id?: string | null
          country?: string | null
          topics?: string[]
          author_id: string
          body?: string
          comment_count?: number
          created_at?: string
          edited_at?: string | null
          hashtags?: string[]
          hidden?: boolean
          id?: string
          image_url?: string | null
          job?: Json | null
          kind?: string
          like_count?: number
          link?: Json | null
          poll_ends_at?: string | null
          poll_multiple?: boolean
          quote_count?: number
          quoted_post_id?: string | null
          repost_count?: number
          thread?: string[]
          repost_of?: string | null
          video_url?: string | null
        }
        Update: {
          accepted_comment_id?: string | null
          country?: string | null
          topics?: string[]
          author_id?: string
          body?: string
          comment_count?: number
          created_at?: string
          edited_at?: string | null
          hashtags?: string[]
          hidden?: boolean
          id?: string
          image_url?: string | null
          job?: Json | null
          kind?: string
          like_count?: number
          link?: Json | null
          poll_ends_at?: string | null
          poll_multiple?: boolean
          quote_count?: number
          quoted_post_id?: string | null
          repost_count?: number
          thread?: string[]
          repost_of?: string | null
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "campus_posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campus_posts_quoted_post_id_fkey"
            columns: ["quoted_post_id"]
            isOneToOne: false
            referencedRelation: "campus_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campus_posts_repost_of_fkey"
            columns: ["repost_of"]
            isOneToOne: false
            referencedRelation: "campus_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      campus_saves: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campus_saves_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "campus_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campus_saves_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      certificates: {
        Row: {
          code: string
          course_id: string | null
          course_title: string
          instructor_name: string | null
          issued_at: string
          recipient_name: string
          revoked_at: string | null
          revoked_reason: string | null
          user_id: string
        }
        Insert: {
          code: string
          course_id?: string | null
          course_title: string
          instructor_name?: string | null
          issued_at?: string
          recipient_name: string
          revoked_at?: string | null
          revoked_reason?: string | null
          user_id: string
        }
        Update: {
          code?: string
          course_id?: string | null
          course_title?: string
          instructor_name?: string | null
          issued_at?: string
          recipient_name?: string
          revoked_at?: string | null
          revoked_reason?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "certificates_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "certificates_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      coach_bookings: {
        Row: {
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          coach_id: string
          coach_joined_at: string | null
          created_at: string
          currency: string
          ends_at: string
          hold_expires_at: string | null
          id: string
          learner_id: string
          learner_joined_at: string | null
          meeting_url: string | null
          note: string | null
          order_id: string | null
          price_minor: number
          reminded_at: string | null
          starts_at: string
          status: string
        }
        Insert: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          coach_id: string
          coach_joined_at?: string | null
          created_at?: string
          currency?: string
          ends_at: string
          hold_expires_at?: string | null
          id?: string
          learner_id: string
          learner_joined_at?: string | null
          meeting_url?: string | null
          note?: string | null
          order_id?: string | null
          price_minor: number
          reminded_at?: string | null
          starts_at: string
          status?: string
        }
        Update: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          coach_id?: string
          coach_joined_at?: string | null
          created_at?: string
          currency?: string
          ends_at?: string
          hold_expires_at?: string | null
          id?: string
          learner_id?: string
          learner_joined_at?: string | null
          meeting_url?: string | null
          note?: string | null
          order_id?: string | null
          price_minor?: number
          reminded_at?: string | null
          starts_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "coach_bookings_cancelled_by_fkey"
            columns: ["cancelled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coach_bookings_coach_id_fkey"
            columns: ["coach_id"]
            isOneToOne: false
            referencedRelation: "coach_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "coach_bookings_learner_id_fkey"
            columns: ["learner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coach_bookings_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      coach_days_off: {
        Row: {
          coach_id: string
          day: string
        }
        Insert: {
          coach_id: string
          day: string
        }
        Update: {
          coach_id?: string
          day?: string
        }
        Relationships: [
          {
            foreignKeyName: "coach_days_off_coach_id_fkey"
            columns: ["coach_id"]
            isOneToOne: false
            referencedRelation: "coach_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      coach_hours: {
        Row: {
          coach_id: string
          end_min: number
          id: number
          start_min: number
          weekday: number
        }
        Insert: {
          coach_id: string
          end_min: number
          id?: never
          start_min: number
          weekday: number
        }
        Update: {
          coach_id?: string
          end_min?: number
          id?: never
          start_min?: number
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "coach_hours_coach_id_fkey"
            columns: ["coach_id"]
            isOneToOne: false
            referencedRelation: "coach_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      coach_profiles: {
        Row: {
          bio: string | null
          created_at: string
          currency: string
          headline: string | null
          meeting_url: string | null
          notice_hours: number
          price_minor: number
          session_minutes: number
          slug: string
          status: string
          timezone: string
          topics: string[]
          updated_at: string
          user_id: string
          window_days: number
        }
        Insert: {
          bio?: string | null
          created_at?: string
          currency?: string
          headline?: string | null
          meeting_url?: string | null
          notice_hours?: number
          price_minor?: number
          session_minutes?: number
          slug: string
          status?: string
          timezone?: string
          topics?: string[]
          updated_at?: string
          user_id: string
          window_days?: number
        }
        Update: {
          bio?: string | null
          created_at?: string
          currency?: string
          headline?: string | null
          meeting_url?: string | null
          notice_hours?: number
          price_minor?: number
          session_minutes?: number
          slug?: string
          status?: string
          timezone?: string
          topics?: string[]
          updated_at?: string
          user_id?: string
          window_days?: number
        }
        Relationships: [
          {
            foreignKeyName: "coach_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      communities: {
        Row: {
          topics: string[]
          course_id: string | null
          cover_url: string | null
          created_at: string
          description: string | null
          id: string
          invite_code: string
          is_official: boolean
          join_mode: string
          join_question: string | null
          name: string
          owner_id: string | null
          rules: string | null
          slug: string
          status: string
        }
        Insert: {
          topics?: string[]
          course_id?: string | null
          cover_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          invite_code?: string
          is_official?: boolean
          join_mode?: string
          join_question?: string | null
          name: string
          owner_id?: string | null
          rules?: string | null
          slug: string
          status?: string
        }
        Update: {
          topics?: string[]
          course_id?: string | null
          cover_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          invite_code?: string
          is_official?: boolean
          join_mode?: string
          join_question?: string | null
          name?: string
          owner_id?: string | null
          rules?: string | null
          slug?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "communities_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communities_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      community_comments: {
        Row: {
          author_id: string | null
          body: string
          created_at: string
          edited_at: string | null
          hidden: boolean
          id: string
          post_id: string
        }
        Insert: {
          author_id?: string | null
          body: string
          created_at?: string
          edited_at?: string | null
          hidden?: boolean
          id?: string
          post_id: string
        }
        Update: {
          author_id?: string | null
          body?: string
          created_at?: string
          edited_at?: string | null
          hidden?: boolean
          id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      community_likes: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      community_members: {
        Row: {
          muted: boolean
          answer: string | null
          community_id: string
          joined_at: string
          role: string
          status: string
          user_id: string
        }
        Insert: {
          muted?: boolean
          answer?: string | null
          community_id: string
          joined_at?: string
          role?: string
          status?: string
          user_id: string
        }
        Update: {
          muted?: boolean
          answer?: string | null
          community_id?: string
          joined_at?: string
          role?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_members_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      community_posts: {
        Row: {
          topic: string | null
          pending_review: boolean
          author_id: string | null
          body: string
          category: string
          comment_count: number
          community_id: string
          created_at: string
          edited_at: string | null
          hidden: boolean
          id: string
          image_url: string | null
          like_count: number
          pinned: boolean
        }
        Insert: {
          topic?: string | null
          pending_review?: boolean
          author_id?: string | null
          body: string
          category?: string
          comment_count?: number
          community_id: string
          created_at?: string
          edited_at?: string | null
          hidden?: boolean
          id?: string
          image_url?: string | null
          like_count?: number
          pinned?: boolean
        }
        Update: {
          topic?: string | null
          pending_review?: boolean
          author_id?: string | null
          body?: string
          category?: string
          comment_count?: number
          community_id?: string
          created_at?: string
          edited_at?: string | null
          hidden?: boolean
          id?: string
          image_url?: string | null
          like_count?: number
          pinned?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "community_posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_posts_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          hidden: boolean
          id: string
          sender_id: string | null
        }
        Insert: {
          body: string
          conversation_id: string
          created_at?: string
          hidden?: boolean
          id?: string
          sender_id?: string | null
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          hidden?: boolean
          id?: string
          sender_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversation_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          course_id: string
          created_at: string
          id: string
          last_message: string | null
          last_message_at: string
          student_id: string
          student_unread: number
          tutor_id: string
          tutor_unread: number
        }
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          last_message?: string | null
          last_message_at?: string
          student_id: string
          student_unread?: number
          tutor_id: string
          tutor_unread?: number
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          last_message?: string | null
          last_message_at?: string
          student_id?: string
          student_unread?: number
          tutor_id?: string
          tutor_unread?: number
        }
        Relationships: [
          {
            foreignKeyName: "conversations_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      coupon_redemptions: {
        Row: {
          coupon_id: string
          created_at: string
          discount_minor: number
          email: string
          id: string
          order_id: string
          user_id: string | null
        }
        Insert: {
          coupon_id: string
          created_at?: string
          discount_minor: number
          email: string
          id?: string
          order_id: string
          user_id?: string | null
        }
        Update: {
          coupon_id?: string
          created_at?: string
          discount_minor?: number
          email?: string
          id?: string
          order_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "coupon_redemptions_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupon_redemptions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupon_redemptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      course_invites: {
        Row: {
          claimed_at: string | null
          claimed_by: string | null
          course_id: string
          created_at: string
          email: string
          emailed_at: string | null
          emails_sent: number
          id: string
          invited_by: string | null
          name: string | null
        }
        Insert: {
          claimed_at?: string | null
          claimed_by?: string | null
          course_id: string
          created_at?: string
          email: string
          emailed_at?: string | null
          emails_sent?: number
          id?: string
          invited_by?: string | null
          name?: string | null
        }
        Update: {
          claimed_at?: string | null
          claimed_by?: string | null
          course_id?: string
          created_at?: string
          email?: string
          emailed_at?: string | null
          emails_sent?: number
          id?: string
          invited_by?: string | null
          name?: string | null
        }
        Relationships: []
      }
      coupons: {
        Row: {
          active: boolean
          applies_to: string
          code: string
          course_ids: string[]
          created_at: string
          created_by: string | null
          currency: string
          description: string | null
          emails: string[]
          ends_at: string | null
          id: string
          kind: string
          max_uses: number | null
          min_order_minor: number
          owner_id: string | null
          per_person: number | null
          product_ids: string[]
          starts_at: string | null
          updated_at: string
          value: number
        }
        Insert: {
          active?: boolean
          applies_to?: string
          code: string
          course_ids?: string[]
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string | null
          emails?: string[]
          ends_at?: string | null
          id?: string
          kind: string
          max_uses?: number | null
          min_order_minor?: number
          owner_id?: string | null
          per_person?: number | null
          product_ids?: string[]
          starts_at?: string | null
          updated_at?: string
          value: number
        }
        Update: {
          active?: boolean
          applies_to?: string
          code?: string
          course_ids?: string[]
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string | null
          emails?: string[]
          ends_at?: string | null
          id?: string
          kind?: string
          max_uses?: number | null
          min_order_minor?: number
          owner_id?: string | null
          per_person?: number | null
          product_ids?: string[]
          starts_at?: string | null
          updated_at?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "coupons_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      course_categories: {
        Row: {
          created_at: string
          id: string
          name: string
          parent_id: string | null
          slug: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          parent_id?: string | null
          slug: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          parent_id?: string | null
          slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "course_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      course_modules: {
        Row: {
          course_id: string
          created_at: string
          id: string
          position: number
          title: string
        }
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          position?: number
          title: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          position?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_modules_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_price_requests: {
        Row: {
          course_id: string
          created_at: string
          current_minor: number
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          id: string
          reason: string | null
          requested_by: string
          requested_minor: number
          status: string
        }
        Insert: {
          course_id: string
          created_at?: string
          current_minor: number
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          id?: string
          reason?: string | null
          requested_by: string
          requested_minor: number
          status?: string
        }
        Update: {
          course_id?: string
          created_at?: string
          current_minor?: number
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          id?: string
          reason?: string | null
          requested_by?: string
          requested_minor?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_price_requests_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_price_requests_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      course_quizzes: {
        Row: {
          course_id: string
          created_at: string
          id: string
          module_id: string
          pass_mark: number
          title: string
        }
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          module_id: string
          pass_mark?: number
          title: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          module_id?: string
          pass_mark?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_quizzes_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_quizzes_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "course_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      course_reviews: {
        Row: {
          admin_reply: string | null
          approved: boolean
          body: string | null
          course_id: string
          created_at: string
          id: string
          rating: number
          replied_at: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          admin_reply?: string | null
          approved?: boolean
          body?: string | null
          course_id: string
          created_at?: string
          id?: string
          rating: number
          replied_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_reply?: string | null
          approved?: boolean
          body?: string | null
          course_id?: string
          created_at?: string
          id?: string
          rating?: number
          replied_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_reviews_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_onboarding: {
        Row: {
          user_id: string
          role: Database["public"]["Enums"]["app_role"]
          required: boolean
          expertise: string[]
          years_experience: number | null
          qualifications: string | null
          phone: string | null
          address: string | null
          tin: string | null
          profile_done_at: string | null
          payout_done_at: string | null
          signed_name: string | null
          signature_key: string | null
          agreement_version: number | null
          agreement_text: string | null
          signed_at: string | null
          signed_ip: string | null
          signed_ua: string | null
          training_done_at: string | null
          completed_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          user_id: string
          role: Database["public"]["Enums"]["app_role"]
          required?: boolean
          expertise?: string[]
          years_experience?: number | null
          qualifications?: string | null
          phone?: string | null
          address?: string | null
          tin?: string | null
          profile_done_at?: string | null
          payout_done_at?: string | null
          signed_name?: string | null
          signature_key?: string | null
          agreement_version?: number | null
          agreement_text?: string | null
          signed_at?: string | null
          signed_ip?: string | null
          signed_ua?: string | null
          training_done_at?: string | null
          completed_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          user_id?: string
          role?: Database["public"]["Enums"]["app_role"]
          required?: boolean
          expertise?: string[]
          years_experience?: number | null
          qualifications?: string | null
          phone?: string | null
          address?: string | null
          tin?: string | null
          profile_done_at?: string | null
          payout_done_at?: string | null
          signed_name?: string | null
          signature_key?: string | null
          agreement_version?: number | null
          agreement_text?: string | null
          signed_at?: string | null
          signed_ip?: string | null
          signed_ua?: string | null
          training_done_at?: string | null
          completed_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      courses: {
        Row: {
          deleted_at: string | null
          deleted_by: string | null
          trashed_status: Database["public"]["Enums"]["course_status"] | null
          access_days: number | null
          category: string | null
          category_id: string | null
          cover_url: string | null
          created_at: string
          currency: string
          description: string | null
          featured: boolean
          group_buy_enabled: boolean
          group_days: number
          group_discount_percent: number
          group_size: number
          id: string
          instructor_id: string
          level: Database["public"]["Enums"]["course_level"]
          marketplace_listed: boolean
          price_minor: number
          published_at: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          skills: string[]
          slug: string
          status: Database["public"]["Enums"]["course_status"]
          submitted_at: string | null
          summary: string | null
          title: string
          updated_at: string
          created_by: string | null
        }
        Insert: {
          deleted_at?: string | null
          deleted_by?: string | null
          trashed_status?: Database["public"]["Enums"]["course_status"] | null
          access_days?: number | null
          category?: string | null
          category_id?: string | null
          cover_url?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          featured?: boolean
          group_buy_enabled?: boolean
          group_days?: number
          group_discount_percent?: number
          group_size?: number
          id?: string
          instructor_id: string
          level?: Database["public"]["Enums"]["course_level"]
          marketplace_listed?: boolean
          price_minor?: number
          published_at?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          skills?: string[]
          slug: string
          status?: Database["public"]["Enums"]["course_status"]
          submitted_at?: string | null
          summary?: string | null
          title: string
          updated_at?: string
          created_by?: string | null
        }
        Update: {
          deleted_at?: string | null
          deleted_by?: string | null
          trashed_status?: Database["public"]["Enums"]["course_status"] | null
          access_days?: number | null
          category?: string | null
          category_id?: string | null
          cover_url?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          featured?: boolean
          group_buy_enabled?: boolean
          group_days?: number
          group_discount_percent?: number
          group_size?: number
          id?: string
          instructor_id?: string
          level?: Database["public"]["Enums"]["course_level"]
          marketplace_listed?: boolean
          price_minor?: number
          published_at?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          skills?: string[]
          slug?: string
          status?: Database["public"]["Enums"]["course_status"]
          submitted_at?: string | null
          summary?: string | null
          title?: string
          updated_at?: string
          created_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "courses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "course_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          course_id: string | null
          created_at: string
          description: string | null
          download_count: number
          file_key: string | null
          file_name: string | null
          file_size: number | null
          file_url: string
          id: string
          lesson_id: string | null
          mime_type: string | null
          title: string
          updated_at: string
          uploaded_by: string | null
          visibility: Database["public"]["Enums"]["document_visibility"]
        }
        Insert: {
          course_id?: string | null
          created_at?: string
          description?: string | null
          download_count?: number
          file_key?: string | null
          file_name?: string | null
          file_size?: number | null
          file_url: string
          id?: string
          lesson_id?: string | null
          mime_type?: string | null
          title: string
          updated_at?: string
          uploaded_by?: string | null
          visibility?: Database["public"]["Enums"]["document_visibility"]
        }
        Update: {
          course_id?: string | null
          created_at?: string
          description?: string | null
          download_count?: number
          file_key?: string | null
          file_name?: string | null
          file_size?: number | null
          file_url?: string
          id?: string
          lesson_id?: string | null
          mime_type?: string | null
          title?: string
          updated_at?: string
          uploaded_by?: string | null
          visibility?: Database["public"]["Enums"]["document_visibility"]
        }
        Relationships: [
          {
            foreignKeyName: "documents_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      email_broadcasts: {
        Row: {
          audience: string
          audience_label: string
          body: string
          created_at: string
          id: string
          recipients: number
          sent_by: string | null
          subject: string
        }
        Insert: {
          audience: string
          audience_label: string
          body: string
          created_at?: string
          id?: string
          recipients?: number
          sent_by?: string | null
          subject: string
        }
        Update: {
          audience?: string
          audience_label?: string
          body?: string
          created_at?: string
          id?: string
          recipients?: number
          sent_by?: string | null
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_broadcasts_sent_by_fkey"
            columns: ["sent_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      email_log: {
        Row: {
          created_at: string
          error: string | null
          id: string
          kind: string
          provider_id: string | null
          ref: string | null
          status: string
          subject: string
          to_email: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          error?: string | null
          id?: string
          kind: string
          provider_id?: string | null
          ref?: string | null
          status: string
          subject: string
          to_email: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          error?: string | null
          id?: string
          kind?: string
          provider_id?: string | null
          ref?: string | null
          status?: string
          subject?: string
          to_email?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      email_templates: {
        Row: {
          design: Json
          html: string
          key: string
          subject: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          design: Json
          html: string
          key: string
          subject: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          design?: Json
          html?: string
          key?: string
          subject?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_templates_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollments: {
        Row: {
          completed_at: string | null
          course_id: string
          enrolled_at: string
          expires_at: string | null
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          course_id: string
          enrolled_at?: string
          expires_at?: string | null
          user_id: string
        }
        Update: {
          completed_at?: string | null
          course_id?: string
          enrolled_at?: string
          expires_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      feature_flags: {
        Row: {
          key: string
          status: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          key: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          key?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "feature_flags_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_buy_members: {
        Row: {
          group_id: string
          joined_at: string
          order_id: string | null
          user_id: string
        }
        Insert: {
          group_id: string
          joined_at?: string
          order_id?: string | null
          user_id: string
        }
        Update: {
          group_id?: string
          joined_at?: string
          order_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_buy_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "group_buys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_buy_members_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_buy_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_buys: {
        Row: {
          code: string
          course_id: string
          created_at: string
          created_by: string | null
          currency: string
          discount_percent: number
          expires_at: string
          filled_at: string | null
          id: string
          size: number
          status: Database["public"]["Enums"]["group_buy_status"]
          unit_price_minor: number
        }
        Insert: {
          code: string
          course_id: string
          created_at?: string
          created_by?: string | null
          currency?: string
          discount_percent: number
          expires_at: string
          filled_at?: string | null
          id?: string
          size: number
          status?: Database["public"]["Enums"]["group_buy_status"]
          unit_price_minor: number
        }
        Update: {
          code?: string
          course_id?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          discount_percent?: number
          expires_at?: string
          filled_at?: string | null
          id?: string
          size?: number
          status?: Database["public"]["Enums"]["group_buy_status"]
          unit_price_minor?: number
        }
        Relationships: [
          {
            foreignKeyName: "group_buys_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_buys_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_notes: {
        Row: {
          body: string
          bookmarked: boolean
          lesson_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          body?: string
          bookmarked?: boolean
          lesson_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string
          bookmarked?: boolean
          lesson_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_notes_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_notes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_progress: {
        Row: {
          completed_at: string
          lesson_id: string
          user_id: string
        }
        Insert: {
          completed_at?: string
          lesson_id: string
          user_id: string
        }
        Update: {
          completed_at?: string
          lesson_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_watch: {
        Row: {
          lesson_id: string
          qualified: boolean
          updated_at: string
          user_id: string
          watched_seconds: number
        }
        Insert: {
          lesson_id: string
          qualified?: boolean
          updated_at?: string
          user_id: string
          watched_seconds?: number
        }
        Update: {
          lesson_id?: string
          qualified?: boolean
          updated_at?: string
          user_id?: string
          watched_seconds?: number
        }
        Relationships: [
          {
            foreignKeyName: "lesson_watch_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lessons: {
        Row: {
          content: string | null
          course_id: string
          created_at: string
          duration_seconds: number | null
          id: string
          is_preview: boolean
          kind: string
          module_id: string
          position: number
          title: string
          updated_at: string
          video_url: string | null
        }
        Insert: {
          content?: string | null
          course_id: string
          created_at?: string
          duration_seconds?: number | null
          id?: string
          is_preview?: boolean
          kind?: string
          module_id: string
          position?: number
          title: string
          updated_at?: string
          video_url?: string | null
        }
        Update: {
          content?: string | null
          course_id?: string
          created_at?: string
          duration_seconds?: number | null
          id?: string
          is_preview?: boolean
          kind?: string
          module_id?: string
          position?: number
          title?: string
          updated_at?: string
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lessons_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lessons_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "course_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      moderation_flags: {
        Row: {
          author_id: string | null
          created_at: string
          details: string | null
          excerpt: string | null
          id: string
          link: string | null
          reason: string
          reporter_id: string | null
          resolved_at: string | null
          resolved_by: string | null
          source: string
          status: string
          target_id: string | null
          target_type: string
        }
        Insert: {
          author_id?: string | null
          created_at?: string
          details?: string | null
          excerpt?: string | null
          id?: string
          link?: string | null
          reason: string
          reporter_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          source: string
          status?: string
          target_id?: string | null
          target_type: string
        }
        Update: {
          author_id?: string | null
          created_at?: string
          details?: string | null
          excerpt?: string | null
          id?: string
          link?: string | null
          reason?: string
          reporter_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          source?: string
          status?: string
          target_id?: string | null
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "moderation_flags_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "moderation_flags_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "moderation_flags_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          card_signature: string | null
          bachs_checkout_id: string | null
          bachs_usd_minor: number | null
          country: string | null
          coupon_id: string | null
          created_at: string
          currency: string
          discount_minor: number
          email: string
          first_name: string
          group_buy_id: string | null
          id: string
          last_name: string
          last_reminded_at: string | null
          note: string | null
          paid_at: string | null
          phone: string | null
          purpose: string
          reference: string
          reminders_sent: number
          state: string | null
          status: Database["public"]["Enums"]["payment_status"]
          total_minor: number
          user_id: string | null
          wallet_minor: number
        }
        Insert: {
          card_signature?: string | null
          bachs_checkout_id?: string | null
          bachs_usd_minor?: number | null
          country?: string | null
          coupon_id?: string | null
          created_at?: string
          currency?: string
          discount_minor?: number
          email: string
          first_name: string
          group_buy_id?: string | null
          id?: string
          last_name: string
          last_reminded_at?: string | null
          note?: string | null
          paid_at?: string | null
          phone?: string | null
          purpose?: string
          reference: string
          reminders_sent?: number
          state?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          total_minor: number
          user_id?: string | null
          wallet_minor?: number
        }
        Update: {
          card_signature?: string | null
          bachs_checkout_id?: string | null
          bachs_usd_minor?: number | null
          country?: string | null
          coupon_id?: string | null
          created_at?: string
          currency?: string
          discount_minor?: number
          email?: string
          first_name?: string
          group_buy_id?: string | null
          id?: string
          last_name?: string
          last_reminded_at?: string | null
          note?: string | null
          paid_at?: string | null
          phone?: string | null
          purpose?: string
          reference?: string
          reminders_sent?: number
          state?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          total_minor?: number
          user_id?: string | null
          wallet_minor?: number
        }
        Relationships: [
          {
            foreignKeyName: "orders_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_group_buy_id_fkey"
            columns: ["group_buy_id"]
            isOneToOne: false
            referencedRelation: "group_buys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_methods: {
        Row: {
          authorization_code: string
          bank: string | null
          brand: string | null
          created_at: string
          exp_month: number | null
          exp_year: number | null
          id: string
          is_default: boolean
          last4: string | null
          provider: string
          user_id: string
        }
        Insert: {
          authorization_code: string
          bank?: string | null
          brand?: string | null
          created_at?: string
          exp_month?: number | null
          exp_year?: number | null
          id?: string
          is_default?: boolean
          last4?: string | null
          provider?: string
          user_id: string
        }
        Update: {
          authorization_code?: string
          bank?: string | null
          brand?: string | null
          created_at?: string
          exp_month?: number | null
          exp_year?: number | null
          id?: string
          is_default?: boolean
          last4?: string | null
          provider?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_methods_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          href: string | null
          id: string
          kind: string
          read_at: string | null
          title: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          href?: string | null
          id?: string
          kind: string
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          href?: string | null
          id?: string
          kind?: string
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount_minor: number
          coach_booking_id: string | null
          course_id: string | null
          created_at: string
          currency: string
          discount_minor: number
          id: string
          instructor_id: string | null
          instructor_share_minor: number
          note: string | null
          order_id: string | null
          paid_at: string | null
          platform_fee_minor: number
          product_id: string | null
          provider: string
          reference: string
          status: Database["public"]["Enums"]["payment_status"]
          user_id: string | null
          sale_source: string | null
        }
        Insert: {
          amount_minor: number
          coach_booking_id?: string | null
          course_id?: string | null
          created_at?: string
          currency?: string
          discount_minor?: number
          id?: string
          instructor_id?: string | null
          instructor_share_minor?: number
          note?: string | null
          order_id?: string | null
          paid_at?: string | null
          platform_fee_minor?: number
          product_id?: string | null
          provider?: string
          reference: string
          status?: Database["public"]["Enums"]["payment_status"]
          user_id?: string | null
          sale_source?: string | null
        }
        Update: {
          amount_minor?: number
          coach_booking_id?: string | null
          course_id?: string | null
          created_at?: string
          currency?: string
          discount_minor?: number
          id?: string
          instructor_id?: string | null
          instructor_share_minor?: number
          note?: string | null
          order_id?: string | null
          paid_at?: string | null
          platform_fee_minor?: number
          product_id?: string | null
          provider?: string
          reference?: string
          status?: Database["public"]["Enums"]["payment_status"]
          user_id?: string | null
          sale_source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_coach_booking_id_fkey"
            columns: ["coach_booking_id"]
            isOneToOne: false
            referencedRelation: "coach_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payout_accounts: {
        Row: {
          account_name: string
          account_number: string
          bank_code: string
          bank_name: string
          updated_at: string
          user_id: string
          verified_at: string | null
        }
        Insert: {
          account_name: string
          account_number: string
          bank_code: string
          bank_name: string
          updated_at?: string
          user_id: string
          verified_at?: string | null
        }
        Update: {
          account_name?: string
          account_number?: string
          bank_code?: string
          bank_name?: string
          updated_at?: string
          user_id?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payout_accounts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      seller_badges: {
        Row: {
          earned_at: string
          milestone: number
          user_id: string
        }
        Insert: {
          earned_at?: string
          milestone: number
          user_id: string
        }
        Update: {
          earned_at?: string
          milestone?: number
          user_id?: string
        }
        Relationships: []
      }
      seller_rewards: {
        Row: {
          address: string | null
          city: string | null
          country: string | null
          created_at: string
          id: string
          milestone: number
          note: string | null
          phone: string | null
          recipient_name: string | null
          reward: string
          shipped_at: string | null
          ships: boolean
          state: string | null
          status: string
          user_id: string
        }
        Insert: {
          address?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          id?: string
          milestone: number
          note?: string | null
          phone?: string | null
          recipient_name?: string | null
          reward: string
          shipped_at?: string | null
          ships?: boolean
          state?: string | null
          status?: string
          user_id: string
        }
        Update: {
          address?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          id?: string
          milestone?: number
          note?: string | null
          phone?: string | null
          recipient_name?: string | null
          reward?: string
          shipped_at?: string | null
          ships?: boolean
          state?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "seller_rewards_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payouts: {
        Row: {
          amount_minor: number
          approved_at: string | null
          approved_by: string | null
          failed_at: string | null
          failure_reason: string | null
          method: string | null
          paid_to: string | null
          bank_details: string | null
          created_at: string
          created_by: string | null
          currency: string
          id: string
          instructor_id: string
          note: string | null
          paid_at: string | null
          reference: string | null
          requested_by_tutor: boolean
          status: Database["public"]["Enums"]["payout_status"]
        }
        Insert: {
          amount_minor: number
          approved_at?: string | null
          approved_by?: string | null
          failed_at?: string | null
          failure_reason?: string | null
          method?: string | null
          paid_to?: string | null
          bank_details?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          instructor_id: string
          note?: string | null
          paid_at?: string | null
          reference?: string | null
          requested_by_tutor?: boolean
          status?: Database["public"]["Enums"]["payout_status"]
        }
        Update: {
          amount_minor?: number
          approved_at?: string | null
          approved_by?: string | null
          failed_at?: string | null
          failure_reason?: string | null
          method?: string | null
          paid_to?: string | null
          bank_details?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          instructor_id?: string
          note?: string | null
          paid_at?: string | null
          reference?: string | null
          requested_by_tutor?: boolean
          status?: Database["public"]["Enums"]["payout_status"]
        }
        Relationships: [
          {
            foreignKeyName: "payouts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payouts_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_settings: {
        Row: {
          referral_hold_days: number
          tutor_referral_percent: number
          tutor_referral_days: number
          usd_rate_naira: number | null
          announcement_active: boolean
          announcement_link: string | null
          announcement_text: string | null
          certificate_signer_name: string | null
          certificate_signer_title: string | null
          coach_commission_percent: number
          commission_percent: number
          hero_bg_url: string | null
          referral_cap_minor: number
          referral_days: number
          referral_friend_percent: number
          referral_percent: number
          id: boolean
          social_instagram: string | null
          social_linkedin: string | null
          social_tiktok: string | null
          social_x: string | null
          social_youtube: string | null
          support_email: string | null
          support_whatsapp: string | null
          tutor_applications_open: boolean
          auto_approve_creators: boolean
          company_rc_number: string | null
          company_address: string | null
          agreement_signer_name: string | null
          agreement_signer_title: string | null
          tutor_agreement: string | null
          tutor_agreement_version: number
          coach_agreement: string | null
          coach_agreement_version: number
          tutor_onboarding_video: string | null
          coach_onboarding_video: string | null
          updated_at: string
          updated_by: string | null
          author_link_commission_percent: number
          book_commission_percent: number
          book_link_commission_percent: number
        }
        Insert: {
          referral_hold_days?: number
          tutor_referral_percent?: number
          tutor_referral_days?: number
          usd_rate_naira?: number | null
          announcement_active?: boolean
          announcement_link?: string | null
          announcement_text?: string | null
          certificate_signer_name?: string | null
          certificate_signer_title?: string | null
          coach_commission_percent?: number
          commission_percent?: number
          hero_bg_url?: string | null
          referral_cap_minor?: number
          referral_days?: number
          referral_friend_percent?: number
          referral_percent?: number
          id?: boolean
          social_instagram?: string | null
          social_linkedin?: string | null
          social_tiktok?: string | null
          social_x?: string | null
          social_youtube?: string | null
          support_email?: string | null
          support_whatsapp?: string | null
          tutor_applications_open?: boolean
          auto_approve_creators?: boolean
          company_rc_number?: string | null
          company_address?: string | null
          agreement_signer_name?: string | null
          agreement_signer_title?: string | null
          tutor_agreement?: string | null
          tutor_agreement_version?: number
          coach_agreement?: string | null
          coach_agreement_version?: number
          tutor_onboarding_video?: string | null
          coach_onboarding_video?: string | null
          updated_at?: string
          updated_by?: string | null
          author_link_commission_percent?: number
          book_commission_percent?: number
          book_link_commission_percent?: number
        }
        Update: {
          referral_hold_days?: number
          tutor_referral_percent?: number
          tutor_referral_days?: number
          usd_rate_naira?: number | null
          announcement_active?: boolean
          announcement_link?: string | null
          announcement_text?: string | null
          certificate_signer_name?: string | null
          certificate_signer_title?: string | null
          coach_commission_percent?: number
          commission_percent?: number
          hero_bg_url?: string | null
          referral_cap_minor?: number
          referral_days?: number
          referral_friend_percent?: number
          referral_percent?: number
          id?: boolean
          social_instagram?: string | null
          social_linkedin?: string | null
          social_tiktok?: string | null
          social_x?: string | null
          social_youtube?: string | null
          support_email?: string | null
          support_whatsapp?: string | null
          tutor_applications_open?: boolean
          auto_approve_creators?: boolean
          company_rc_number?: string | null
          company_address?: string | null
          agreement_signer_name?: string | null
          agreement_signer_title?: string | null
          tutor_agreement?: string | null
          tutor_agreement_version?: number
          coach_agreement?: string | null
          coach_agreement_version?: number
          tutor_onboarding_video?: string | null
          coach_onboarding_video?: string | null
          updated_at?: string
          updated_by?: string | null
          author_link_commission_percent?: number
          book_commission_percent?: number
          book_link_commission_percent?: number
        }
        Relationships: [
          {
            foreignKeyName: "platform_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      product_access: {
        Row: {
          granted_at: string
          payment_id: string | null
          product_id: string
          user_id: string
        }
        Insert: {
          granted_at?: string
          payment_id?: string | null
          product_id: string
          user_id: string
        }
        Update: {
          granted_at?: string
          payment_id?: string | null
          product_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_access_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_access_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_access_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      product_downloads: {
        Row: {
          created_at: string
          file_id: string | null
          id: string
          product_id: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          file_id?: string | null
          id?: string
          product_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          file_id?: string | null
          id?: string
          product_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_downloads_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "product_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_downloads_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_downloads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      product_files: {
        Row: {
          created_at: string
          file_key: string
          file_name: string
          file_size: number | null
          id: string
          mime_type: string | null
          position: number
          product_id: string
        }
        Insert: {
          created_at?: string
          file_key: string
          file_name: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          position?: number
          product_id: string
        }
        Update: {
          created_at?: string
          file_key?: string
          file_name?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          position?: number
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_files_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_reviews: {
        Row: {
          admin_reply: string | null
          approved: boolean
          body: string | null
          created_at: string
          id: string
          product_id: string
          rating: number
          replied_at: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          admin_reply?: string | null
          approved?: boolean
          body?: string | null
          created_at?: string
          id?: string
          product_id: string
          rating: number
          replied_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_reply?: string | null
          approved?: boolean
          body?: string | null
          created_at?: string
          id?: string
          product_id?: string
          rating?: number
          replied_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          category_id: string | null
          compare_at_minor: number | null
          cover_url: string | null
          created_at: string
          added_by: string | null
          creator_id: string
          currency: string
          description: string | null
          featured: boolean
          formats: string[]
          gallery: string[]
          id: string
          kind: Database["public"]["Enums"]["product_kind"]
          price_minor: number
          product_type: string | null
          release_at: string | null
          video_url: string | null
          pay_what_you_want: boolean
          suggested_minor: number | null
          release_notified_at: string | null
          download_limit: number | null
          details: Json
          published_at: string | null
          review_note: string | null
          slug: string
          status: Database["public"]["Enums"]["product_status"]
          summary: string | null
          tags: string[]
          title: string
          updated_at: string
        }
        Insert: {
          category_id?: string | null
          compare_at_minor?: number | null
          cover_url?: string | null
          created_at?: string
          added_by?: string | null
          creator_id: string
          currency?: string
          description?: string | null
          featured?: boolean
          formats?: string[]
          gallery?: string[]
          id?: string
          kind: Database["public"]["Enums"]["product_kind"]
          price_minor?: number
          product_type?: string | null
          release_at?: string | null
          video_url?: string | null
          pay_what_you_want?: boolean
          suggested_minor?: number | null
          release_notified_at?: string | null
          download_limit?: number | null
          details?: Json
          published_at?: string | null
          review_note?: string | null
          slug: string
          status?: Database["public"]["Enums"]["product_status"]
          summary?: string | null
          tags?: string[]
          title: string
          updated_at?: string
        }
        Update: {
          category_id?: string | null
          compare_at_minor?: number | null
          cover_url?: string | null
          created_at?: string
          added_by?: string | null
          creator_id?: string
          currency?: string
          description?: string | null
          featured?: boolean
          formats?: string[]
          gallery?: string[]
          id?: string
          kind?: Database["public"]["Enums"]["product_kind"]
          price_minor?: number
          product_type?: string | null
          release_at?: string | null
          video_url?: string | null
          pay_what_you_want?: boolean
          suggested_minor?: number | null
          release_notified_at?: string | null
          download_limit?: number | null
          details?: Json
          published_at?: string | null
          review_note?: string | null
          slug?: string
          status?: Database["public"]["Enums"]["product_status"]
          summary?: string | null
          tags?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "course_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          signup_city: string | null
          signup_country: string | null
          avatar_url: string | null
          bio: string | null
          cover_url: string | null
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          full_name: string | null
          guide_state: Json
          headline: string | null
          id: string
          interests: string[]
          last_seen_at: string | null
          learning_goal: string | null
          linkedin_url: string | null
          country: string | null
          location: string | null
          muted_until: string | null
          notification_prefs: Json
          onboarded_at: string | null
          profile_public: boolean
          referral_code: string
          referred_at: string | null
          referred_by: string | null
          show_current_learning: boolean
          skill_level: string | null
          status: Database["public"]["Enums"]["account_status"]
          strikes: number
          trusted_tutor: boolean
          updated_at: string
          username: string | null
          website_url: string | null
          weekly_goal: number | null
          weekly_hours: string | null
          x_url: string | null
        }
        Insert: {
          signup_city?: string | null
          signup_country?: string | null
          avatar_url?: string | null
          bio?: string | null
          cover_url?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          full_name?: string | null
          guide_state?: Json
          headline?: string | null
          id: string
          interests?: string[]
          last_seen_at?: string | null
          learning_goal?: string | null
          linkedin_url?: string | null
          country?: string | null
          location?: string | null
          muted_until?: string | null
          notification_prefs?: Json
          onboarded_at?: string | null
          profile_public?: boolean
          referral_code?: string
          referred_at?: string | null
          referred_by?: string | null
          show_current_learning?: boolean
          skill_level?: string | null
          status?: Database["public"]["Enums"]["account_status"]
          strikes?: number
          trusted_tutor?: boolean
          updated_at?: string
          username?: string | null
          website_url?: string | null
          weekly_goal?: number | null
          weekly_hours?: string | null
          x_url?: string | null
        }
        Update: {
          signup_city?: string | null
          signup_country?: string | null
          avatar_url?: string | null
          bio?: string | null
          cover_url?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          full_name?: string | null
          guide_state?: Json
          headline?: string | null
          id?: string
          interests?: string[]
          last_seen_at?: string | null
          learning_goal?: string | null
          linkedin_url?: string | null
          country?: string | null
          location?: string | null
          muted_until?: string | null
          notification_prefs?: Json
          onboarded_at?: string | null
          profile_public?: boolean
          referral_code?: string
          referred_at?: string | null
          referred_by?: string | null
          show_current_learning?: boolean
          skill_level?: string | null
          status?: Database["public"]["Enums"]["account_status"]
          strikes?: number
          trusted_tutor?: boolean
          updated_at?: string
          username?: string | null
          website_url?: string | null
          weekly_goal?: number | null
          weekly_hours?: string | null
          x_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_attempts: {
        Row: {
          answers: Json
          created_at: string
          id: string
          passed: boolean
          quiz_id: string
          score: number
          user_id: string
        }
        Insert: {
          answers?: Json
          created_at?: string
          id?: string
          passed: boolean
          quiz_id: string
          score: number
          user_id: string
        }
        Update: {
          answers?: Json
          created_at?: string
          id?: string
          passed?: boolean
          quiz_id?: string
          score?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_attempts_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "course_quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_attempts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_questions: {
        Row: {
          correct_index: number
          explanation: string | null
          id: string
          options: string[]
          position: number
          prompt: string
          quiz_id: string
        }
        Insert: {
          correct_index: number
          explanation?: string | null
          id?: string
          options: string[]
          position?: number
          prompt: string
          quiz_id: string
        }
        Update: {
          correct_index?: number
          explanation?: string | null
          id?: string
          options?: string[]
          position?: number
          prompt?: string
          quiz_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_questions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "course_quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      role_applications: {
        Row: {
          created_at: string
          id: string
          message: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          role: Database["public"]["Enums"]["app_role"]
          status: Database["public"]["Enums"]["application_status"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          message?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          role: Database["public"]["Enums"]["app_role"]
          status?: Database["public"]["Enums"]["application_status"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          status?: Database["public"]["Enums"]["application_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_applications_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_applications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_courses: {
        Row: {
          course_id: string
          created_at: string
          user_id: string
        }
        Insert: {
          course_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_courses_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_courses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_products: {
        Row: {
          created_at: string
          product_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          product_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          product_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_products_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_products_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      support_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          is_staff: boolean
          sender_id: string | null
          thread_id: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          is_staff?: boolean
          sender_id?: string | null
          thread_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          is_staff?: boolean
          sender_id?: string | null
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "support_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      support_threads: {
        Row: {
          assigned_to: string | null
          created_at: string
          id: string
          last_message_at: string
          staff_unread: boolean
          status: Database["public"]["Enums"]["thread_status"]
          subject: string
          user_id: string
          user_unread: boolean
        }
        Insert: {
          assigned_to?: string | null
          created_at?: string
          id?: string
          last_message_at?: string
          staff_unread?: boolean
          status?: Database["public"]["Enums"]["thread_status"]
          subject: string
          user_id: string
          user_unread?: boolean
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          id?: string
          last_message_at?: string
          staff_unread?: boolean
          status?: Database["public"]["Enums"]["thread_status"]
          subject?: string
          user_id?: string
          user_unread?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "support_threads_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_threads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_badges: {
        Row: {
          badge_id: string
          earned_at: string
          seen_at: string | null
          user_id: string
        }
        Insert: {
          badge_id: string
          earned_at?: string
          seen_at?: string | null
          user_id: string
        }
        Update: {
          badge_id?: string
          earned_at?: string
          seen_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_badges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          granted_at: string
          granted_by: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          granted_at?: string
          granted_by?: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          granted_at?: string
          granted_by?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_strikes: {
        Row: {
          created_at: string
          flag_id: string | null
          given_by: string | null
          id: string
          reason: string
          user_id: string
        }
        Insert: {
          created_at?: string
          flag_id?: string | null
          given_by?: string | null
          id?: string
          reason: string
          user_id: string
        }
        Update: {
          created_at?: string
          flag_id?: string | null
          given_by?: string | null
          id?: string
          reason?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_strikes_flag_id_fkey"
            columns: ["flag_id"]
            isOneToOne: false
            referencedRelation: "moderation_flags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_strikes_given_by_fkey"
            columns: ["given_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_strikes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      visits: {
        Row: {
          browser: string | null
          channel: string
          city: string | null
          country: string | null
          created_at: string
          device: string | null
          id: string
          landing_path: string
          last_path: string | null
          last_seen_at: string
          os: string | null
          pages: number
          referrer: string | null
          referrer_host: string | null
          region: string | null
          user_id: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
          visitor_id: string
        }
        Insert: {
          browser?: string | null
          channel?: string
          city?: string | null
          country?: string | null
          created_at?: string
          device?: string | null
          id?: string
          landing_path: string
          last_path?: string | null
          last_seen_at?: string
          os?: string | null
          pages?: number
          referrer?: string | null
          referrer_host?: string | null
          region?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          visitor_id: string
        }
        Update: {
          browser?: string | null
          channel?: string
          city?: string | null
          country?: string | null
          created_at?: string
          device?: string | null
          id?: string
          landing_path?: string
          last_path?: string | null
          last_seen_at?: string
          os?: string | null
          pages?: number
          referrer?: string | null
          referrer_host?: string | null
          region?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          visitor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "visits_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_clicks: {
        Row: {
          country: string | null
          created_at: string
          device: string | null
          id: number
          inviter_id: string
          source: string | null
        }
        Insert: {
          country?: string | null
          created_at?: string
          device?: string | null
          id?: number
          inviter_id: string
          source?: string | null
        }
        Update: {
          country?: string | null
          created_at?: string
          device?: string | null
          id?: number
          inviter_id?: string
          source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "referral_clicks_inviter_id_fkey"
            columns: ["inviter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_devices: {
        Row: {
          device: string
          last_seen: string
          user_id: string
        }
        Insert: {
          device: string
          last_seen?: string
          user_id: string
        }
        Update: {
          device?: string
          last_seen?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_devices_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_rewards: {
        Row: {
          amount_minor: number
          clawed_minor: number
          created_at: string
          currency: string
          friend_id: string
          id: string
          kind: string
          order_id: string | null
          paid_at: string | null
          payment_id: string | null
          release_at: string
          status: string
          user_id: string
          void_reason: string | null
        }
        Insert: {
          amount_minor: number
          clawed_minor?: number
          created_at?: string
          currency?: string
          friend_id: string
          id?: string
          kind: string
          order_id?: string | null
          paid_at?: string | null
          payment_id?: string | null
          release_at?: string
          status?: string
          user_id: string
          void_reason?: string | null
        }
        Update: {
          amount_minor?: number
          clawed_minor?: number
          created_at?: string
          currency?: string
          friend_id?: string
          id?: string
          kind?: string
          order_id?: string | null
          paid_at?: string | null
          payment_id?: string | null
          release_at?: string
          status?: string
          user_id?: string
          void_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "referral_rewards_friend_id_fkey"
            columns: ["friend_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_rewards_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_transactions: {
        Row: {
          referral_reward_id: string | null
          amount_minor: number
          coach_booking_id: string | null
          created_at: string
          created_by: string | null
          currency: string
          group_buy_id: string | null
          id: number
          kind: string
          note: string | null
          order_id: string | null
          referral_friend_id: string | null
          user_id: string
        }
        Insert: {
          referral_reward_id?: string | null
          amount_minor: number
          coach_booking_id?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          group_buy_id?: string | null
          id?: never
          kind: string
          note?: string | null
          order_id?: string | null
          referral_friend_id?: string | null
          user_id: string
        }
        Update: {
          referral_reward_id?: string | null
          amount_minor?: number
          coach_booking_id?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          group_buy_id?: string | null
          id?: never
          kind?: string
          note?: string | null
          order_id?: string | null
          referral_friend_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_transactions_coach_booking_id_fkey"
            columns: ["coach_booking_id"]
            isOneToOne: false
            referencedRelation: "coach_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_transactions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_transactions_group_buy_id_fkey"
            columns: ["group_buy_id"]
            isOneToOne: false
            referencedRelation: "group_buys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_transactions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      toggle_project_reaction: { Args: { p_message: string; p_user: string; p_emoji: string }; Returns: undefined }
      project_storage_used: { Args: { p_owner: string }; Returns: number }
      admin_signups_by_country: {
        Args: { p_since?: string | null }
        Returns: { country: string; signups: number; active_30d: number; paying: number }[]
      }
      renew_enrollments: {
        Args: { p_course_ids: string[]; p_user_id: string }
        Returns: undefined
      }
      admin_active_users: {
        Args: { p_days?: number; p_end?: string }
        Returns: number
      }
      admin_daily_activity: {
        Args: { p_days?: number; p_end?: string }
        Returns: {
          day: string
          signups: number
          enrollments: number
          completions: number
          page_views: number
          active_users: number
        }[]
      }
      admin_instructor_balances: {
        Args: never
        Returns: {
          instructor_id: string
          full_name: string
          earned_minor: number
          paid_minor: number
          pending_minor: number
          sales: number
        }[]
      }
      admin_list_users: {
        Args: { p_search?: string; p_role?: Database["public"]["Enums"]["app_role"]; p_deleted?: boolean; p_limit?: number; p_offset?: number }
        Returns: {
          id: string
          email: string
          full_name: string
          avatar_url: string
          roles: Database["public"]["Enums"]["app_role"][]
          status: Database["public"]["Enums"]["account_status"]
          created_at: string
          last_sign_in_at: string
          email_confirmed: boolean
          deleted_at: string
          enrollment_count: number
          course_count: number
          total_count: number
        }[]
      }
      admin_monthly_revenue: {
        Args: { p_months?: number }
        Returns: {
          month: string
          gross_minor: number
          platform_minor: number
          instructor_minor: number
          sales: number
        }[]
      }
      admin_top_courses: {
        Args: { p_days?: number; p_limit?: number; p_end?: string }
        Returns: {
          course_id: string
          title: string
          enrollments: number
          completions: number
          learners: number
        }[]
      }
      admin_top_pages: {
        Args: { p_days?: number; p_limit?: number; p_end?: string }
        Returns: {
          path: string
          views: number
          visitors: number
        }[]
      }
      admin_traffic_report: {
        Args: { p_days?: number; p_end?: string }
        Returns: Json
      }
      blog_post_metrics: {
        Args: never
        Returns: {
          post_id: string
          views: number
          likes: number
          comments: number
          pending: number
          avg_read: number
        }[]
      }
      can_use_session_channel: {
        Args: { p_topic: string }
        Returns: boolean
      }
      cancel_coach_booking: {
        Args: { p_booking: string; p_by: string; p_reason: string }
        Returns: boolean
      }
      course_is_published: {
        Args: { p_course_id: string }
        Returns: boolean
      }
      course_lesson_counts: {
        Args: { p_course_ids: string[] }
        Returns: {
          course_id: string
          lesson_count: number
        }[]
      }
      course_metrics: {
        Args: never
        Returns: {
          course_id: string
          students: number
          completed: number
          revenue_minor: number
          rating: number
          reviews: number
          pending_reviews: number
        }[]
      }
      course_ratings: {
        Args: { p_course_ids: string[] }
        Returns: {
          course_id: string
          rating: number
          reviews: number
        }[]
      }
      credit_group_member: {
        Args: { p_group: string; p_user: string }
        Returns: undefined
      }
      expire_group_buys: {
        Args: never
        Returns: number
      }
      has_role: {
        Args: { p_role: Database["public"]["Enums"]["app_role"] }
        Returns: boolean
      }
      is_admin: {
        Args: never
        Returns: boolean
      }
      is_community_member: {
        Args: { p_community: string }
        Returns: boolean
      }
      is_enrolled: {
        Args: { p_course_id: string }
        Returns: boolean
      }
      is_instructor: {
        Args: never
        Returns: boolean
      }
      mark_thread_read: {
        Args: { p_thread_id: string }
        Returns: undefined
      }
      my_profile: {
        Args: never
        Returns: {
          status: Database["public"]["Enums"]["account_status"]
          deleted_at: string
          last_seen_at: string
          notification_prefs: Json
          learning_goal: string
          skill_level: string
          weekly_hours: string
          weekly_goal: number
          onboarded_at: string
          show_current_learning: boolean
          updated_at: string
        }[]
      }
      owns_course: {
        Args: { p_course_id: string }
        Returns: boolean
      }
      award_seller_badges: {
        Args: { p_user: string; p_ladder: number[] }
        Returns: number[]
      }
      seller_sales: {
        Args: { p_user: string }
        Returns: number
      }
      payout_held: {
        Args: { p_user: string }
        Returns: number
      }
      next_withdrawal_at: {
        Args: { p_user: string }
        Returns: string
      }
      payout_available: {
        Args: { p_user: string }
        Returns: number
      }
      product_ratings: {
        Args: { p_product_ids: string[] }
        Returns: {
          product_id: string
          rating: number
          reviews: number
        }[]
      }
      quiz_progress: {
        Args: { p_user_id: string; p_course_ids: string[] }
        Returns: {
          course_id: string
          quizzes: number
          passed: number
        }[]
      }
      release_coach_holds: {
        Args: never
        Returns: number
      }
      request_payout: {
        Args: { p_user: string; p_amount: number; p_bank: string }
        Returns: string
      }
      rls_auto_enable: {
        Args: never
        Returns: unknown
      }
      spend_wallet: {
        Args: { p_user: string; p_amount: number; p_order: string }
        Returns: boolean
      }
      claim_course_invites: {
        Args: { p_user_id: string; p_email: string }
        Returns: number
      }
      claim_referral: {
        Args: { p_user: string; p_code: string }
        Returns: boolean
      }
      release_referral_rewards: {
        Args: never
        Returns: number
      }
      reward_referral: {
        Args: { p_order: string }
        Returns: undefined
      }
      track_visit: {
        Args: { p_visit_id: string; p_visitor_id: string; p_user_id: string; p_path: string; p_new_campaign: boolean; p_referrer: string; p_referrer_host: string; p_utm_source: string; p_utm_medium: string; p_utm_campaign: string; p_utm_term: string; p_utm_content: string; p_channel: string; p_country: string; p_region: string; p_city: string; p_device: string; p_browser: string; p_os: string }
        Returns: string
      }
      user_id_by_email: {
        Args: { p_email: string }
        Returns: string
      }
      wallet_balance: {
        Args: { p_user: string }
        Returns: number
      }
    }
    Enums: {
      account_status: "active" | "suspended"
      announcement_status: "draft" | "scheduled" | "published" | "archived"
      app_role: "super_admin" | "editor" | "accountant" | "tutor" | "student" | "coach" | "event_manager" | "community_owner" | "reviewer" | "content_editor"
      application_status: "pending" | "approved" | "rejected"
      course_level: "beginner" | "intermediate" | "advanced"
      course_status: "draft" | "pending" | "published" | "rejected" | "archived"
      document_visibility: "public" | "enrolled" | "private"
      group_buy_status: "open" | "filled" | "expired"
      payment_status: "pending" | "success" | "failed" | "refunded"
      payout_status: "pending" | "paid" | "cancelled"
      post_status: "draft" | "published" | "scheduled"
      product_kind: "template" | "ebook" | "resource_pack" | "bundle"
      product_status: "draft" | "pending" | "published" | "rejected" | "archived"
      thread_status: "open" | "pending" | "closed"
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
      account_status: ["active", "suspended"],
      announcement_status: ["draft", "scheduled", "published", "archived"],
      app_role: ["super_admin", "editor", "accountant", "tutor", "student", "coach", "event_manager", "community_owner", "reviewer", "content_editor"],
      application_status: ["pending", "approved", "rejected"],
      course_level: ["beginner", "intermediate", "advanced"],
      course_status: ["draft", "pending", "published", "rejected", "archived"],
      document_visibility: ["public", "enrolled", "private"],
      group_buy_status: ["open", "filled", "expired"],
      payment_status: ["pending", "success", "failed", "refunded"],
      payout_status: ["pending", "paid", "cancelled"],
      post_status: ["draft", "published", "scheduled"],
      product_kind: ["template", "ebook", "resource_pack", "bundle"],
      product_status: ["draft", "pending", "published", "rejected", "archived"],
      thread_status: ["open", "pending", "closed"],
    },
  },
} as const
