import {
  Award,
  Cake,
  Coffee,
  Crown,
  CupSoda,
  Flame,
  Gem,
  Gift,
  Heart,
  IceCreamCone,
  Leaf,
  ShoppingBag,
  Smile,
  Star,
  Utensils,
  Zap,
} from 'lucide-react';
import type { StampIconKey } from './WalletCardPreview';

export function renderStampIcon(iconKey: StampIconKey, className: string) {
  switch (iconKey) {
    case 'star':
      return <Star className={className} strokeWidth={2.2} />;
    case 'flame':
      return <Flame className={className} strokeWidth={2.2} />;
    case 'award':
      return <Award className={className} strokeWidth={2.2} />;
    case 'gift':
      return <Gift className={className} strokeWidth={2.2} />;
    case 'heart':
      return <Heart className={className} strokeWidth={2.2} />;
    case 'crown':
      return <Crown className={className} strokeWidth={2.2} />;
    case 'zap':
      return <Zap className={className} strokeWidth={2.2} />;
    case 'cupSoda':
      return <CupSoda className={className} strokeWidth={2.2} />;
    case 'utensils':
      return <Utensils className={className} strokeWidth={2.2} />;
    case 'iceCream':
      return <IceCreamCone className={className} strokeWidth={2.2} />;
    case 'cake':
      return <Cake className={className} strokeWidth={2.2} />;
    case 'shoppingBag':
      return <ShoppingBag className={className} strokeWidth={2.2} />;
    case 'gem':
      return <Gem className={className} strokeWidth={2.2} />;
    case 'leaf':
      return <Leaf className={className} strokeWidth={2.2} />;
    case 'smile':
      return <Smile className={className} strokeWidth={2.2} />;
    case 'coffee':
      return <Coffee className={className} strokeWidth={2.2} />;
  }
}
