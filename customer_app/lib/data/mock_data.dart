// Mock data used until the backend API is ready.
// Same menu as the admin panel's frontend/src/data/mockData.js.
// MRP and tags are extra display data for the app's design (not in the admin panel yet).
import 'models.dart';

// Demo OTP (Firebase phone auth will send a real OTP later).
const demoOtp = '123456';

const storeSettings = StoreSettings(
  storeName: 'Click Mart 24',
  phone: '9000000000',
  deliveryCharge: 10,
  freeDeliveryAbove: 100,
  minOrderValue: 50,
);

const categories = [
  Category(
    id: 'cat-1',
    name: 'Chai',
    emoji: '🍵',
    sortOrder: 1,
    image: 'assets/categories/chai.jpg',
    description: 'Premium tea & chai for your daily refreshment',
  ),
  Category(
    id: 'cat-2',
    name: 'Tea',
    emoji: '🫖',
    sortOrder: 2,
    image: 'assets/categories/tea.jpg',
    description: 'Black, green, herbal and more',
  ),
  Category(
    id: 'cat-3',
    name: 'Coffee',
    emoji: '☕',
    sortOrder: 3,
    image: 'assets/categories/coffee.jpg',
    description: 'Hot and cold coffee beverages',
  ),
  Category(
    id: 'cat-4',
    name: 'Snacks',
    emoji: '🥪',
    sortOrder: 4,
    image: 'assets/categories/snacks.jpg',
    description: 'Samosa, kachori, sandwich and more',
  ),
  Category(
    id: 'cat-5',
    name: 'Others',
    emoji: '🍪',
    sortOrder: 5,
    image: 'assets/categories/others.jpg',
    description: 'Biscuits, cookies and everyday items',
  ),
];

const products = [
  Product(
    id: 'p-1',
    name: 'Masala Chai',
    categoryId: 'cat-1',
    price: 20,
    mrp: 25,
    tag: 'Bestseller',
    description: 'Traditional Indian masala chai with aromatic spices.',
    image: 'assets/products/masala-chai.jpg',
  ),
  Product(
    id: 'p-2',
    name: 'Adrak Chai',
    categoryId: 'cat-1',
    price: 20,
    description: 'Ginger chai, fresh and hot.',
    image: 'assets/products/ginger-tea.jpg',
  ),
  Product(
    id: 'p-3',
    name: 'Elaichi Chai',
    categoryId: 'cat-1',
    price: 25,
    mrp: 30,
    description: 'Rich elaichi flavoured milk tea.',
    image: 'assets/products/elaichi-chai.jpg',
  ),
  Product(
    id: 'p-4',
    name: 'Kulhad Chai',
    categoryId: 'cat-1',
    price: 30,
    tag: 'New Arrival',
    description: 'Masala chai served in a clay cup.',
  ),
  Product(
    id: 'p-5',
    name: 'Green Tea',
    categoryId: 'cat-2',
    price: 30,
    description: 'Healthy and refreshing green tea.',
    image: 'assets/products/green-tea.jpg',
  ),
  Product(id: 'p-6', name: 'Lemon Tea', categoryId: 'cat-2', price: 25, description: 'Black tea with lemon and honey.'),
  Product(
    id: 'p-16',
    name: 'Ginger Tea',
    categoryId: 'cat-2',
    price: 25,
    description: 'Hot tea with a fresh ginger flavour.',
    image: 'assets/products/ginger-tea.jpg',
  ),
  Product(
    id: 'p-7',
    name: 'Strong Coffee',
    categoryId: 'cat-3',
    price: 40,
    description: 'Premium strong black coffee.',
    image: 'assets/products/strong-coffee.jpg',
  ),
  Product(
    id: 'p-8',
    name: 'Cold Coffee',
    categoryId: 'cat-3',
    price: 80,
    mrp: 90,
    tag: 'Bestseller',
    description: 'Chilled and refreshing coffee.',
    image: 'assets/products/cold-coffee.jpg',
  ),
  Product(
    id: 'p-13',
    name: 'Cappuccino',
    categoryId: 'cat-3',
    price: 60,
    tag: 'New Arrival',
    description: 'Rich and creamy coffee with fresh milk.',
    image: 'assets/products/cappuccino.jpg',
  ),
  Product(
    id: 'p-9',
    name: 'Samosa',
    categoryId: 'cat-4',
    price: 30,
    mrp: 35,
    tag: 'Bestseller',
    description: 'Crispy and spicy potato samosa.',
    image: 'assets/products/samosa.jpg',
  ),
  Product(
    id: 'p-10',
    name: 'Kachori',
    categoryId: 'cat-4',
    price: 25,
    description: 'Stuffed kachori with masala filling.',
    image: 'assets/products/kachori.jpg',
  ),
  Product(
    id: 'p-11',
    name: 'Veg Sandwich',
    categoryId: 'cat-4',
    price: 50,
    description: 'Fresh and healthy vegetable sandwich.',
    image: 'assets/products/veg-sandwich.jpg',
    available: false,
  ),
  Product(
    id: 'p-14',
    name: 'Veg Burger',
    categoryId: 'cat-4',
    price: 70,
    description: 'Classic veg burger with fresh veggies.',
    image: 'assets/products/veg-burger.jpg',
    available: false,
  ),
  Product(
    id: 'p-12',
    name: 'Biscuits',
    categoryId: 'cat-5',
    price: 15,
    description: 'Assorted everyday biscuits.',
    image: 'assets/products/biscuits.jpg',
  ),
  Product(
    id: 'p-15',
    name: 'Butter Cookies',
    categoryId: 'cat-5',
    price: 60,
    mrp: 70,
    description: 'Premium butter cookies.',
    image: 'assets/products/butter-cookies.jpg',
  ),
];

/// Shown on Home under "Popular Items".
const popularIds = ['p-1', 'p-9', 'p-8', 'p-3', 'p-13', 'p-15'];

/// Shown on Home under "Recommended for You".
const recommendedIds = ['p-2', 'p-10', 'p-5', 'p-12', 'p-7', 'p-16'];

const popularSearches = ['Masala Chai', 'Tea', 'Coffee', 'Samosa', 'Biscuits', 'Cookies'];
