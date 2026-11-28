export type UserRole = 'buyer' | 'producer';

export type AppView =
  | 'home'
  | 'explore'
  | 'product-detail'
  | 'cart'
  | 'checkout'
  | 'order-success'
  | 'order-tracking'
  | 'chat'
  | 'favorites'
  | 'buyer-orders'
  | 'profile'
  | 'login'
  | 'register'
  | 'producer-dashboard'
  | 'producer-inventory'
  | 'producer-publish'
  | 'producer-orders'
  | 'producer-analytics'
  | 'claims';

export type ProductCategory =
  | 'Mariscos'
  | 'Frutas'
  | 'Vegetales'
  | 'Granos'
  | 'Lácteos'
  | 'Huevos'
  | 'Ganado'
  | 'Tubérculos';

export type IllustrationKind =
  | 'seafood'
  | 'fish'
  | 'shrimp'
  | 'lobster'
  | 'octopus'
  | 'crab'
  | 'plantains'
  | 'avocados'
  | 'tomatoes'
  | 'cheese'
  | 'coffee'
  | 'yuca'
  | 'lemon'
  | 'cacao'
  | 'mango'
  | 'combo'
  | 'eggs'
  | 'farm';

export interface Producer {
  id: string;
  name: string;
  farmName: string;
  location: string;
  province: string;
  distanceKm: number;
  rating: number;
  reviewCount: number;
  verified: boolean;
  bio: string;
  specialty: string;
  phone: string;
  hasFreight?: boolean;
  freightNote?: string;
  avatarUrl?: string;
  initials: string;
}

export interface ProductReview {
  id: string;
  author: string;
  dateLabel: string;
  rating: number;
  comment: string;
}

export interface Product {
  id: string;
  name: string;
  varietyNote: string;
  category: ProductCategory;
  price: number;
  originalPrice?: number;
  unit: string;
  stock: number;
  maxStock: number;
  producerId: string;
  producerName: string;
  farmName: string;
  location: string;
  province: string;
  rating: number;
  reviewCount: number;
  organic: boolean;
  featured?: boolean;
  tagLabel?: string;
  description: string;
  imageUrl?: string;
  illustration: IllustrationKind;
  availability: 'inmediata' | 'programada';
  paused?: boolean;
  publishedAgo: string;
  soldCount?: number;
  reviews: ProductReview[];
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export type OrderStatus =
  | 'nuevo'
  | 'preparacion'
  | 'enviado'
  | 'completado'
  | 'cancelado';

export type DeliveryMethod = 'domicilio' | 'retiro';
export type PaymentMethod = 'contra_entrega' | 'transferencia' | 'tarjeta';

export interface OrderItem {
  productId: string;
  productName: string;
  producerName: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  subtotal: number;
  imageUrl?: string;
  illustration: IllustrationKind;
}

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface OrderTracking {
  orderId: string;
  producerId: string;
  originName: string;
  originLocation: string;
  originCoords: LatLngPoint;
  destinationCoords: LatLngPoint;
  currentCoords: LatLngPoint;
  progressPercent: number;
  etaMinutes: number;
  distanceKm: number;
  driverName: string;
  driverPhone: string;
  vehicleLabel: string;
  currentCheckpoint: string;
  updatedAt: string;
}

export interface Order {
  id: string;
  createdAt?: string;
  createdAtLabel: string;
  status: OrderStatus;
  producerId?: string;
  buyerName: string;
  buyerEmail?: string;
  buyerInitials: string;
  buyerPhone: string;
  buyerAddress: string;
  province: string;
  municipality: string;
  referencePoint?: string;
  deliveryMethod: DeliveryMethod;
  paymentMethod: PaymentMethod;
  deliveryCost: number;
  subtotal: number;
  total: number;
  estimatedDelivery: string;
  items: OrderItem[];
  tracking?: OrderTracking;
}

export type ChatSenderRole = 'buyer' | 'producer';

export interface ChatMessage {
  id: string;
  threadId: string;
  senderRole: ChatSenderRole;
  senderName: string;
  text: string;
  imageUrl?: string;
  timestamp: string;
}

export interface ChatThread {
  id: string;
  producerId: string;
  producerName: string;
  farmName: string;
  producerPhone: string;
  producerProvince: string;
  producerAvatarUrl?: string;
  producerInitials: string;
  buyerName: string;
  buyerEmail: string;
  buyerLocation: string;
  productId?: string;
  productName?: string;
  orderId?: string;
  unreadCount: number;
  messages: ChatMessage[];
}

export interface UserSession {
  isAuthenticated: boolean;
  role: UserRole;
  firebaseUid?: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  farmName?: string;
  hasFreight?: boolean;
  freightNote?: string;
}

export interface ToastNotification {
  id: string;
  message: string;
  type: 'success' | 'info' | 'warning';
}
