import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const profiles = pgTable('profiles', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull().default(''),
  role: text('role').notNull().default('user'), // 'admin' | 'user'
  designation: text('designation').notNull().default(''),
  bio: text('bio').notNull().default(''),
  avatarUrl: text('avatar_url').notNull().default(''),
  socialLinks: jsonb('social_links').$type<Record<string, string>>().notNull().default({}),
  publicEmail: text('public_email').notNull().default(''),
  publicPhone: text('public_phone').notNull().default(''),
  publicLocation: text('public_location').notNull().default(''),
  showContactPublicly: boolean('show_contact_publicly').notNull().default(false),
  isFounder: boolean('is_founder').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const linkedinUsers = pgTable('linkedin_users', {
  id: serial('id').primaryKey(),
  linkedinSub: text('linkedin_sub').notNull().unique(),
  email: text('email').notNull().default(''),
  normalizedEmail: text('normalized_email').notNull().default(''),
  fullName: text('full_name').notNull().default(''),
  headline: text('headline').notNull().default('IDEA BRIDGE Member'),
  avatarUrl: text('avatar_url').notNull().default(''),
  linkedinProfileUrl: text('linkedin_profile_url').notNull().default(''),
  normalizedLinkedinUrl: text('normalized_linkedin_url').notNull().default(''),
  phone: text('phone').notNull().default(''),
  normalizedPhone: text('normalized_phone').notNull().default(''),
  isAuthorizedPublisher: boolean('is_authorized_publisher').notNull().default(true),
  role: text('role').notNull().default('member'), // 'member' | 'admin'
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const oauthSessions = pgTable('oauth_sessions', {
  id: serial('id').primaryKey(),
  sessionId: text('session_id').notNull().unique(),
  linkedinSub: text('linkedin_sub').notNull(),
  accessToken: text('access_token').notNull().default(''),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const opportunityCategories = pgTable('opportunity_categories', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const opportunities = pgTable('opportunities', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  organizationName: text('organization_name').notNull(),
  organizationLogo: text('organization_logo').notNull().default(''),
  categoryId: integer('category_id').references(() => opportunityCategories.id, {
    onDelete: 'set null',
  }),
  categorySlug: text('category_slug').notNull(),
  shortDescription: text('short_description').notNull(),
  overview: text('overview').notNull().default(''),
  eligibility: text('eligibility').notNull(),
  qualification: text('qualification').notNull().default(''),
  requiredSkills: text('required_skills').notNull().default(''),
  applicationProcess: text('application_process').notNull().default(''),
  documentsRequired: text('documents_required').notNull().default(''),
  location: text('location').notNull(),
  applicationMode: text('application_mode').notNull().default('Online'),
  openingDate: text('opening_date').notNull().default(''),
  deadline: text('deadline').notNull().default(''),
  officialApplicationUrl: text('official_application_url').notNull(),
  officialSourceUrl: text('official_source_url').notNull(),
  lastVerifiedDate: text('last_verified_date').notNull(),
  status: text('status').notNull().default('Open'),
  publicationStatus: text('publication_status').notNull().default('Draft'),
  isFeatured: boolean('is_featured').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const videos = pgTable('videos', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  youtubeUrl: text('youtube_url').notNull().default(''),
  videoFileUrl: text('video_file_url').notNull().default(''),
  description: text('description').notNull(),
  category: text('category').notNull(),
  duration: text('duration').notNull().default(''),
  thumbnailUrl: text('thumbnail_url').notNull().default(''),
  opportunityId: integer('opportunity_id').references(() => opportunities.id, {
    onDelete: 'set null',
  }),
  authorSub: text('author_sub').notNull().default(''),
  authorName: text('author_name').notNull().default('IDEA BRIDGE'),
  authorAvatar: text('author_avatar').notNull().default(''),
  authorLinkedinUrl: text('author_linkedin_url').notNull().default(''),
  shareCount: integer('share_count').notNull().default(0),
  publishedDate: text('published_date').notNull().default(''),
  publicationStatus: text('publication_status').notNull().default('Draft'), // 'Draft' | 'Published' | 'Removed'
  isFeatured: boolean('is_featured').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const videoLikes = pgTable(
  'video_likes',
  {
    id: serial('id').primaryKey(),
    videoId: integer('video_id')
      .references(() => videos.id, { onDelete: 'cascade' })
      .notNull(),
    userSub: text('user_sub').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('video_likes_video_user_idx').on(t.videoId, t.userSub)],
);

export const videoComments = pgTable('video_comments', {
  id: serial('id').primaryKey(),
  videoId: integer('video_id')
    .references(() => videos.id, { onDelete: 'cascade' })
    .notNull(),
  authorSub: text('author_sub').notNull(),
  authorName: text('author_name').notNull(),
  authorAvatar: text('author_avatar').notNull().default(''),
  authorLinkedinUrl: text('author_linkedin_url').notNull().default(''),
  content: text('content').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const announcements = pgTable('announcements', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  organizationName: text('organization_name').notNull().default(''),
  content: text('content').notNull(),
  category: text('category').notNull(),
  eligibility: text('eligibility').notNull().default(''),
  importantDates: text('important_dates').notNull().default(''),
  linkUrl: text('link_url').notNull().default(''),
  youtubeUrl: text('youtube_url').notNull().default(''),
  lastVerifiedDate: text('last_verified_date').notNull().default(''),
  publishedDate: text('published_date').notNull(),
  expiresAt: text('expires_at').notNull().default(''),
  authorSub: text('author_sub').notNull().default(''),
  authorName: text('author_name').notNull().default('IDEA BRIDGE Admin'),
  authorEmail: text('author_email').notNull().default(''),
  authorLinkedinUrl: text('author_linkedin_url').notNull().default(''),
  isPublished: boolean('is_published').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const services = pgTable('services', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  basePriceInr: integer('base_price_inr').notNull().default(900),
  eligibleForFreeFirst: boolean('eligible_for_free_first').notNull().default(true),
  deliverables: jsonb('deliverables').$type<string[]>().notNull().default([]),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const portfolioProjects = pgTable('portfolio_projects', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  clientName: text('client_name').notNull().default(''),
  summary: text('summary').notNull(),
  liveUrl: text('live_url').notNull().default(''),
  demoUrl: text('demo_url').notNull().default(''),
  imageUrl: text('image_url').notNull().default(''),
  techStack: text('tech_stack').notNull().default(''),
  deliveryYear: text('delivery_year').notNull().default(''),
  isPublished: boolean('is_published').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const clientInquiries = pgTable('client_inquiries', {
  id: serial('id').primaryKey(),
  inquiryCode: text('inquiry_code').notNull().unique(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull().default(''),
  city: text('city').notNull().default(''),
  educationBackground: text('education_background').notNull().default(''),
  linkedinSub: text('linkedin_sub').notNull().default(''),
  linkedinProfileUrl: text('linkedin_profile_url').notNull().default(''),
  githubUrl: text('github_url').notNull().default(''),
  portfolioUrl: text('portfolio_url').notNull().default(''),
  otherLinks: jsonb('other_links').$type<string[]>().notNull().default([]),
  projectTitle: text('project_title').notNull(),
  websiteCategory: text('website_category').notNull(),
  projectDescription: text('project_description').notNull(),
  additionalRequirements: text('additional_requirements').notNull().default(''),
  requiredPages: text('required_pages').notNull().default(''),
  requiredFunctionality: text('required_functionality').notNull().default(''),
  requiredFeatures: text('required_features').notNull().default(''),
  referenceWebsites: text('reference_websites').notNull().default(''),
  referenceFiles: jsonb('reference_files')
    .$type<Array<{ name: string; url: string }>>()
    .notNull()
    .default([]),
  pptTopic: text('ppt_topic').notNull().default(''),
  slideCount: integer('slide_count').notNull().default(0),
  preferredDeliveryDate: text('preferred_delivery_date').notNull().default(''),
  isFirstProject: boolean('is_first_project').notNull().default(true),
  orderNumberForCustomer: integer('order_number_for_customer').notNull().default(1),
  pricingTier: text('pricing_tier').notNull().default('FREE_FIRST_ORDER'), // 'FREE_FIRST_ORDER' | 'PAID_ORDER'
  calculatedPriceInr: integer('calculated_price_inr').notNull().default(0),
  previousProjectRef: text('previous_project_ref').notNull().default(''),
  projectSummary: text('project_summary').notNull().default(''),
  emailDeliveryStatus: text('email_delivery_status').notNull().default('Pending'),
  eligibilityStatus: text('eligibility_status').notNull().default('Pending Review'),
  sheetsSyncStatus: text('sheets_sync_status').notNull().default('Pending'),
  adminNotes: text('admin_notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const projectRequirements = pgTable('project_requirements', {
  id: serial('id').primaryKey(),
  requirementCode: text('requirement_code').notNull().unique(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull(),
  normalizedEmail: text('normalized_email').notNull().default(''),
  contactNumber: text('contact_number').notNull(),
  whatsappNumber: text('whatsapp_number').notNull().default(''),
  projectName: text('project_name').notNull(),
  projectCategory: text('project_category').notNull(),
  projectDescription: text('project_description').notNull(),
  requiredServices: jsonb('required_services').$type<string[]>().notNull().default([]),
  technologies: text('technologies').notNull().default(''),
  projectFeatures: text('project_features').notNull().default(''),
  budget: text('budget').notNull().default(''),
  expectedDeliveryDate: text('expected_delivery_date').notNull().default(''),
  additionalRequirements: text('additional_requirements').notNull().default(''),
  referenceFiles: jsonb('reference_files')
    .$type<Array<{ name: string; url: string }>>()
    .notNull()
    .default([]),
  status: text('status').notNull().default('New'), // 'New' | 'Reviewing' | 'Contacted' | 'Accepted' | 'Rejected' | 'Completed'
  sheetsSyncStatus: text('sheets_sync_status').notNull().default('Pending'),
  adminNotes: text('admin_notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const callBookings = pgTable('call_bookings', {
  id: serial('id').primaryKey(),
  bookingCode: text('booking_code').notNull().unique(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  whatsappNumber: text('whatsapp_number').notNull().default(''),
  callTopic: text('call_topic').notNull(),
  meetingMode: text('meeting_mode').notNull().default('Google Meet'),
  preferredDate: text('preferred_date').notNull(),
  preferredTimeSlot: text('preferred_time_slot').notNull(),
  notes: text('notes').notNull().default(''),
  status: text('status').notNull().default('Requested'), // 'Requested' | 'Confirmed' | 'Completed' | 'Cancelled'
  adminNotes: text('admin_notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const adminNotifications = pgTable('admin_notifications', {
  id: serial('id').primaryKey(),
  type: text('type').notNull(), // 'requirement' | 'service_order' | 'showcase'
  referenceId: integer('reference_id').notNull().default(0),
  referenceCode: text('reference_code').notNull(),
  personName: text('person_name').notNull(),
  summary: text('summary').notNull().default(''),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const customerOrders = pgTable('customer_orders', {
  id: serial('id').primaryKey(),
  inquiryId: integer('inquiry_id')
    .references(() => clientInquiries.id, { onDelete: 'cascade' })
    .notNull(),
  linkedinSub: text('linkedin_sub').notNull().default(''),
  normalizedLinkedinUrl: text('normalized_linkedin_url').notNull().default(''),
  normalizedEmail: text('normalized_email').notNull().default(''),
  normalizedPhone: text('normalized_phone').notNull().default(''),
  serviceCategory: text('service_category').notNull(),
  orderNumber: integer('order_number').notNull().default(1),
  isFreeOrder: boolean('is_free_order').notNull().default(true),
  priceInr: integer('price_inr').notNull().default(0),
  status: text('status').notNull().default('Active'), // 'Active' | 'Completed' | 'Cancelled'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const websiteProjects = pgTable('website_projects', {
  id: serial('id').primaryKey(),
  inquiryId: integer('inquiry_id').references(() => clientInquiries.id, {
    onDelete: 'set null',
  }),
  projectCode: text('project_code').notNull().unique(),
  clientName: text('client_name').notNull(),
  clientEmail: text('client_email').notNull(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  isFreeFirstProject: boolean('is_free_first_project').notNull().default(false),
  totalPriceInr: integer('total_price_inr').notNull().default(0),
  thirdPartyCostsNote: text('third_party_costs_note').notNull().default(''),
  status: text('status').notNull().default('Discovery'),
  targetDeliveryDate: text('target_delivery_date').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const paymentMilestones = pgTable('payment_milestones', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .references(() => websiteProjects.id, { onDelete: 'cascade' })
    .notNull(),
  milestoneNumber: integer('milestone_number').notNull(),
  title: text('title').notNull(),
  amountInr: integer('amount_inr').notNull(),
  status: text('status').notNull().default('Pending'),
  dueDate: text('due_date').notNull().default(''),
  paidAt: timestamp('paid_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const contactMessages = pgTable('contact_messages', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  status: text('status').notNull().default('Unread'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const siteSettings = pgTable('site_settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  value: jsonb('value').$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const visitorLogs = pgTable('visitor_logs', {
  id: serial('id').primaryKey(),
  pagePath: text('page_path').notNull(),
  visitedAt: timestamp('visited_at').defaultNow().notNull(),
});

export const showcaseProjects = pgTable('showcase_projects', {
  id: serial('id').primaryKey(),
  submissionCode: text('submission_code').notNull().default(''),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  technologiesUsed: text('technologies_used').notNull().default(''),
  displayName: text('display_name').notNull(),
  isAnonymous: boolean('is_anonymous').notNull().default(false),
  institutionName: text('institution_name').notNull().default(''),
  collegeName: text('college_name').notNull().default(''),
  contactEmail: text('contact_email').notNull(),
  contactNumber: text('contact_number').notNull().default(''),
  showContactEmailPublicly: boolean('show_contact_email_publicly').notNull().default(false),
  authorSub: text('author_sub').notNull().default(''),
  authorUid: text('author_uid').notNull().default(''),
  profileSlug: text('profile_slug').notNull().default(''),
  visibility: text('visibility').notNull().default('Public'), // 'Public' | 'Private' | 'Pending'
  linkedinUrl: text('linkedin_url').notNull().default(''),
  githubUrl: text('github_url').notNull().default(''),
  demoUrl: text('demo_url').notNull().default(''),
  summary: text('summary').notNull(),
  documentation: text('documentation').notNull().default(''),
  documentationFiles: jsonb('documentation_files')
    .$type<Array<{ name: string; url: string }>>()
    .notNull()
    .default([]),
  screenshots: jsonb('screenshots').$type<string[]>().notNull().default([]),
  termsAccepted: boolean('terms_accepted').notNull().default(false),
  riskAccepted: boolean('risk_accepted').notNull().default(false),
  termsVersion: text('terms_version').notNull().default('1.0'),
  moderationStatus: text('moderation_status').notNull().default('Approved'),
  sheetsSyncStatus: text('sheets_sync_status').notNull().default('Pending'),
  freelancePermissionGranted: boolean('freelance_permission_granted').notNull().default(false),
  freelancePlatforms: jsonb('freelance_platforms').$type<string[]>().notNull().default([]),
  freelanceSyncStatus: text('freelance_sync_status').notNull().default('Not Requested'),
  freelanceSyncDetails: jsonb('freelance_sync_details')
    .$type<Array<{
      platformId: string;
      platformName: string;
      tier: string;
      status: string;
      syncedAt?: string;
      externalUrl?: string;
      portalUrl?: string;
      detail?: string;
    }>>()
    .notNull()
    .default([]),
  adminNotes: text('admin_notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const showcaseInquiries = pgTable('showcase_inquiries', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .references(() => showcaseProjects.id, { onDelete: 'cascade' })
    .notNull(),
  senderName: text('sender_name').notNull(),
  senderEmail: text('sender_email').notNull(),
  organization: text('organization').notNull().default(''),
  message: text('message').notNull(),
  emailDeliveryStatus: text('email_delivery_status').notNull().default('Saved'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const showcasePaymentPasses = pgTable('showcase_payment_passes', {
  id: serial('id').primaryKey(),
  passCode: text('pass_code').notNull().unique(),
  actorSub: text('actor_sub').notNull(),
  normalizedEmail: text('normalized_email').notNull().default(''),
  normalizedPhone: text('normalized_phone').notNull().default(''),
  normalizedLinkedinUrl: text('normalized_linkedin_url').notNull().default(''),
  cycleNumber: integer('cycle_number').notNull().default(1),
  amountInr: integer('amount_inr').notNull().default(10),
  amountPaise: integer('amount_paise').notNull().default(1000),
  currency: text('currency').notNull().default('INR'),
  creditsGranted: integer('credits_granted').notNull().default(5),
  razorpayOrderId: text('razorpay_order_id').notNull().unique(),
  razorpayPaymentId: text('razorpay_payment_id').notNull().default(''),
  razorpaySignature: text('razorpay_signature').notNull().default(''),
  status: text('status').notNull().default('Created'), // 'Created' | 'Paid' | 'Failed'
  paidAt: timestamp('paid_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const communityPosts = pgTable('community_posts', {
  id: serial('id').primaryKey(),
  authorSub: text('author_sub').notNull(),
  authorName: text('author_name').notNull(),
  authorAvatar: text('author_avatar').notNull().default(''),
  authorHeadline: text('author_headline').notNull().default('IDEA BRIDGE Developer'),
  authorLinkedinUrl: text('author_linkedin_url').notNull().default(''),
  category: text('category').notNull().default('Project Update'), // 'Project Update' | 'Achievement' | 'Technical Post'
  content: text('content').notNull(),
  imageUrl: text('image_url').notNull().default(''),
  shareCount: integer('share_count').notNull().default(0),
  moderationStatus: text('moderation_status').notNull().default('Active'), // 'Active' | 'Removed'
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const communityPostLikes = pgTable(
  'community_post_likes',
  {
    id: serial('id').primaryKey(),
    postId: integer('post_id')
      .references(() => communityPosts.id, { onDelete: 'cascade' })
      .notNull(),
    userSub: text('user_sub').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('community_likes_post_user_idx').on(t.postId, t.userSub)],
);

export const communityPostComments = pgTable('community_post_comments', {
  id: serial('id').primaryKey(),
  postId: integer('post_id')
    .references(() => communityPosts.id, { onDelete: 'cascade' })
    .notNull(),
  authorSub: text('author_sub').notNull(),
  authorName: text('author_name').notNull(),
  authorAvatar: text('author_avatar').notNull().default(''),
  authorLinkedinUrl: text('author_linkedin_url').notNull().default(''),
  content: text('content').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const aptitudeQuestions = pgTable('aptitude_questions', {
  id: serial('id').primaryKey(),
  companyName: text('company_name').notNull().default('General'),
  topic: text('topic').notNull().default('Quantitative Aptitude'),
  difficulty: text('difficulty').notNull().default('Intermediate'),
  questionText: text('question_text').notNull(),
  options: jsonb('options').$type<string[]>().notNull().default([]),
  correctOptionIndex: integer('correct_option_index').notNull().default(0),
  explanation: text('explanation').notNull().default(''),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Relations
export const opportunityCategoriesRelations = relations(opportunityCategories, ({ many }) => ({
  opportunities: many(opportunities),
}));

export const opportunitiesRelations = relations(opportunities, ({ one, many }) => ({
  category: one(opportunityCategories, {
    fields: [opportunities.categoryId],
    references: [opportunityCategories.id],
  }),
  videos: many(videos),
}));

export const videosRelations = relations(videos, ({ one, many }) => ({
  opportunity: one(opportunities, {
    fields: [videos.opportunityId],
    references: [opportunities.id],
  }),
  likes: many(videoLikes),
  comments: many(videoComments),
}));

export const websiteProjectsRelations = relations(websiteProjects, ({ one, many }) => ({
  inquiry: one(clientInquiries, {
    fields: [websiteProjects.inquiryId],
    references: [clientInquiries.id],
  }),
  milestones: many(paymentMilestones),
}));

export const paymentMilestonesRelations = relations(paymentMilestones, ({ one }) => ({
  project: one(websiteProjects, {
    fields: [paymentMilestones.projectId],
    references: [websiteProjects.id],
  }),
}));

export const showcaseProjectsRelations = relations(showcaseProjects, ({ many }) => ({
  inquiries: many(showcaseInquiries),
}));

export const showcaseInquiriesRelations = relations(showcaseInquiries, ({ one }) => ({
  project: one(showcaseProjects, {
    fields: [showcaseInquiries.projectId],
    references: [showcaseProjects.id],
  }),
}));

export const communityPostsRelations = relations(communityPosts, ({ many }) => ({
  likes: many(communityPostLikes),
  comments: many(communityPostComments),
}));
