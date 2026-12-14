// Starter menu, loaded into the database by the admin's "Importer le menu de départ" button
// (admin > Menu, only while the menu is empty). After that, the menu is edited in the admin only:
// this file is not read again. Replace these demo dishes with yours, or start empty and add
// dishes in the admin. Prices in euros, VAT included.

export type Dish = {
  name: string
  price: number
  description?: string
  soldOut?: boolean
}

export type Category = {
  title: string
  dishes: Dish[]
}

// d(name, price, description?, soldOut?)
const d = (name: string, price: number, description?: string, soldOut = false): Dish => ({
  name,
  price,
  description,
  soldOut,
})

// The homepage category cards link to "Pizzas", "Calzones", "Pâtes" and "Desserts" (src/components/HomePage.tsx)
export const menu: Category[] = [
  {
    title: 'Pizzas',
    dishes: [
      d('Margherita', 11, 'Tomate, mozzarella, basilic'),
      d('Regina', 13, 'Tomate, mozzarella, jambon, champignons'),
      d('Diavola', 13.5, 'Tomate, mozzarella, salami piquant, poivrons'),
      d('Quattro formaggi', 14.5, 'Tomate, mozzarella, gorgonzola, parmesan, chèvre'),
      d('Vegetariana', 13, 'Tomate, mozzarella, légumes grillés, olives'),
      d('Bianca', 14, 'Crème, mozzarella, roquette, jambon cru, copeaux de parmesan'),
    ],
  },
  {
    title: 'Calzones',
    dishes: [
      d('Calzone classique', 14, 'Tomate, mozzarella, jambon, champignons, œuf'),
      d('Calzone végétarien', 13.5, 'Tomate, mozzarella, épinards, ricotta'),
    ],
  },
  {
    title: 'Pâtes',
    dishes: [
      d('Spaghetti bolognese', 13, 'Sauce tomate et bœuf mijoté'),
      d('Penne all’arrabbiata', 11.5, 'Sauce tomate pimentée, ail, persil'),
      d('Tagliatelle carbonara', 13.5, 'Crème, lardons, jaune d’œuf, parmesan'),
      d('Lasagne maison', 14, 'Bœuf, sauce tomate, béchamel, gratinée au four'),
    ],
  },
  {
    title: 'Desserts',
    dishes: [
      d('Tiramisu maison', 6.5, 'Mascarpone, café, cacao'),
      d('Panna cotta', 6, 'Coulis de fruits rouges'),
      d('Moelleux au chocolat', 7, 'Cœur fondant, boule de glace vanille'),
    ],
  },
]

export type Supplement = { name: string; price: number }

export const supplements: Supplement[] = [
  { name: 'Mozzarella', price: 2 },
  { name: 'Champignons', price: 2 },
  { name: 'Jambon', price: 3 },
  { name: 'Salami piquant', price: 3 },
  { name: 'Roquette', price: 1.5 },
  { name: 'Burrata', price: 4.5 },
  { name: 'Œuf', price: 1.5 },
]

// Supplements are offered on these categories only
const supplementCategories = ['Pizzas', 'Calzones']

export const canHaveSupplements = (categoryTitle: string) => supplementCategories.includes(categoryTitle)
