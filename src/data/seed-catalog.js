// Catálogo original. Se muestra mientras Firebase no esté configurado y sirve
// para la carga inicial desde el panel. Después, los datos viven en Firestore.
const MENU = {
  cortes: [
    {
      id: "c1",
      title: "Picaña de Res (Corte Especial)",
      desc: "Jugoso corte de res seleccionado con su capa de grasa perfecta a la parrilla, acompañado de chimichurri de la casa.",
      price: 75,
      image: "https://images.unsplash.com/photo-1544025162-d76694265947?w=300&auto=format&fit=crop&q=60"
    },
    {
      id: "c2",
      title: "Ojo de Bife",
      desc: "Tierno y jugoso centro de lomo alto a la parrilla, asado al término que prefieras.",
      price: 65,
      image: "https://images.unsplash.com/photo-1558030006-450675393462?w=300&auto=format&fit=crop&q=60"
    },
    {
      id: "c3",
      title: "Bife de Chorizo",
      desc: "El clásico corte argentino, sabroso, grueso y con el dorado ideal por fuera.",
      price: 60,
      image: "https://images.unsplash.com/photo-1600891964599-f61ba0e24092?w=300&auto=format&fit=crop&q=60"
    },
    {
      id: "c4",
      title: "Churrasco Tradicional",
      desc: "Filete de res a la parrilla sazonado con sal parrillera al punto exacto de cocción.",
      price: 50,
      image: "https://images.unsplash.com/photo-1546964124-0cce460f38ef?w=300&auto=format&fit=crop&q=60"
    }
  ],
  guarniciones: [
    {
      id: "g1",
      title: "Arroz con Queso",
      desc: "El tradicional arroz batido cruceño con abundante queso y leche, cremoso y caliente.",
      price: 15,
      image: "https://images.unsplash.com/photo-1627308595229-7830a5c91f9f?w=300&auto=format&fit=crop&q=60"
    },
    {
      id: "g2",
      title: "Papas Fritas Crujientes",
      desc: "Papas cortadas a mano, doradas y crujientes por fuera, suaves por dentro.",
      price: 12,
      image: "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=300&auto=format&fit=crop&q=60"
    },
    {
      id: "g3",
      title: "Yuca Frita / Cocida",
      desc: "Yucas locales servidas cocidas suaves o fritas super crocantes.",
      price: 10,
      image: "https://images.unsplash.com/photo-1585238342024-78d387f4a707?w=300&auto=format&fit=crop&q=60"
    },
    {
      id: "g4",
      title: "Ensalada Rústica Fresca",
      desc: "Mezcla de lechuga orgánica, tomate jugoso y cebolla morada con aderezo parrillero.",
      price: 10,
      image: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=300&auto=format&fit=crop&q=60"
    }
  ],
  bebidas: [
    {
      id: "b1",
      title: "Coca-Cola Familiar 2 Litros",
      desc: "Helada y lista para compartir con todo el grupo.",
      price: 15,
      image: "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=300&auto=format&fit=crop&q=60"
    },
    {
      id: "b2",
      title: "Jarra de Jugo Natural",
      desc: "Elige tu fruta favorita: Limón, Naranja, Maracuyá o Carambola. Exprimido al instante.",
      price: 20,
      image: "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=300&auto=format&fit=crop&q=60"
    },
    {
      id: "b3",
      title: "Cerveza Huari (620ml)",
      desc: "La cerveza nacional de calidad premium hecha con agua de vertiente.",
      price: 22,
      image: "https://images.unsplash.com/photo-1608270586620-248524c67de9?w=300&auto=format&fit=crop&q=60"
    },
    {
      id: "b4",
      title: "Agua Mineral Embotellada",
      desc: "Agua mineralizada local, disponible con o sin gas (500ml).",
      price: 8,
      image: "/agua_mineral.webp"
    }
  ]
};

// stock: null = "sin control de stock" (siempre disponible) hasta que el admin ponga un número.
export const SEED_PRODUCTS = Object.entries(MENU).flatMap(([category, items]) =>
  items.map((item, index) => ({ ...item, category, order: index, stock: null, active: true }))
);
