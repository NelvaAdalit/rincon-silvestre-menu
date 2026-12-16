// Solo se incluyen los íconos que se usan. Para agregar uno: impórtalo y súmalo a la lista.
import { Calendar, Clock, MapPin, MessageCircle, Send, ShoppingCart, createIcons } from 'lucide';

export const renderIcons = () =>
  createIcons({ icons: { Calendar, Clock, MapPin, MessageCircle, Send, ShoppingCart } });
