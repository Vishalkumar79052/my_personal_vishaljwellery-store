import bcrypt from "bcryptjs";
import { JEWELLERY_PRODUCTS } from "./initialProducts.js";

const DEFAULT_CATEGORIES = [
  { _id: "66d8e0000000000000000401", name: "Rings", slug: "rings", description: "Solitaires, eternity bands, and diamond cocktail rings", image: "https://images.unsplash.com/photo-1605100804763-247f67b3557e?w=800", featured: true, sortOrder: 1 },
  { _id: "66d8e0000000000000000402", name: "Necklaces", slug: "necklaces", description: "Chokers, collar necklaces, and bridal sets", image: "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=800", featured: true, sortOrder: 2 },
  { _id: "66d8e0000000000000000403", name: "Earrings", slug: "earrings", description: "Studs, chandelier drops, and diamond hoops", image: "https://images.unsplash.com/photo-1630019852942-f89202989a59?w=800", featured: true, sortOrder: 3 },
  { _id: "66d8e0000000000000000404", name: "Bracelets", slug: "bracelets", description: "Tennis bracelets, cuffs, and charm bracelets", image: "https://images.unsplash.com/photo-1611591475817-21a4f028441f?w=800", featured: true, sortOrder: 4 },
  { _id: "66d8e0000000000000000405", name: "Bangles", slug: "bangles", description: "Traditional 22K gold & diamond encrusted bangles", image: "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?w=800", featured: false, sortOrder: 5 },
  { _id: "66d8e0000000000000000406", name: "Pendants", slug: "pendants", description: "Gemstone solitaires and bespoke religious motifs", image: "https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=800", featured: false, sortOrder: 6 },
  { _id: "66d8e0000000000000000407", name: "Bridal Sets", slug: "bridal-sets", description: "Complete royal wedding trousseau suites", image: "https://images.unsplash.com/photo-1544816155-12df9643f363?w=800", featured: true, sortOrder: 7 },
  { _id: "66d8e0000000000000000408", name: "Solitaires", slug: "solitaires", description: "GIA certified natural and lab-grown diamonds", image: "https://images.unsplash.com/photo-1603561591411-07134e71a2a9?w=800", featured: true, sortOrder: 8 },
];

let users = [];
let products = [];
let orders = [];
let categories = [];
let settingsDoc = null;

function generateId() {
  return (
    "66d8" +
    Math.random().toString(16).slice(2, 10).padEnd(8, "0") +
    Date.now().toString(16).slice(-12).padStart(12, "0")
  );
}

function attachAddressesHelper(list = []) {
  const arr = list.map((a) => ({
    _id: a._id ? String(a._id) : generateId(),
    fullName: a.fullName || "",
    line1: a.line1 || "",
    line2: a.line2 || "",
    city: a.city || "",
    state: a.state || "",
    postalCode: a.postalCode || "",
    country: a.country || "India",
    phone: a.phone || "",
    isDefault: Boolean(a.isDefault),
  }));
  Object.defineProperty(arr, "id", {
    enumerable: false,
    configurable: true,
    value(subId) {
      return arr.find((item) => String(item._id) === String(subId)) || null;
    },
  });
  return arr;
}

function stripDocMethods(obj) {
  const copy = { ...obj };
  delete copy.matchPassword;
  delete copy.toSafeObject;
  delete copy.toObject;
  delete copy.save;
  delete copy.deleteOne;
  delete copy.populate;
  return copy;
}

function applySelect(doc, selectStr) {
  if (!selectStr) return doc;
  const tokens = String(selectStr).trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return doc;

  const isExclusion = tokens.every((t) => t.startsWith("-"));
  if (isExclusion) {
    const excluded = new Set(tokens.map((t) => t.slice(1)));
    const result = { ...doc };
    for (const key of excluded) {
      delete result[key];
    }
    return result;
  }

  const included = new Set(tokens.filter((t) => !t.startsWith("-")));
  const result = { _id: doc._id };
  for (const key of included) {
    if (key in doc) result[key] = doc[key];
  }
  return result;
}

function createUserDocument(raw) {
  const doc = {
    _id: raw._id ? String(raw._id) : generateId(),
    name: raw.name || "",
    email: (raw.email || "").toLowerCase().trim(),
    password: raw.password || "",
    phone: raw.phone || "",
    role: raw.role || "user",
    avatar: raw.avatar || "",
    address: raw.address || {},
    addresses: attachAddressesHelper(Array.isArray(raw.addresses) ? raw.addresses : raw.address?.line1 ? [{ ...raw.address, isDefault: true }] : []),
    wishlist: Array.isArray(raw.wishlist) ? raw.wishlist.map((id) => String(id?._id || id)) : [],
    cart: Array.isArray(raw.cart)
      ? raw.cart.map((item) => ({
          product: item.product?._id ? String(item.product._id) : String(item.product),
          quantity: Number(item.quantity) || 1,
        }))
      : [],
    isActive: raw.role === "admin" ? true : raw.isActive !== undefined ? Boolean(raw.isActive) : true,
    createdAt: raw.createdAt ? new Date(raw.createdAt) : new Date(),
    updatedAt: raw.updatedAt ? new Date(raw.updatedAt) : new Date(),
  };

  doc.matchPassword = async function (entered) {
    if (!this.password || !entered) return false;
    return bcrypt.compare(entered, this.password);
  };

  doc.toSafeObject = function () {
    const copy = stripDocMethods(this);
    delete copy.password;
    return copy;
  };

  doc.toObject = function () {
    return stripDocMethods(this);
  };

  doc.save = async function () {
    if (doc.role === "admin") {
      doc.isActive = true;
    }
    if (doc.password && !doc.password.startsWith("$2")) {
      const salt = await bcrypt.genSalt(10);
      doc.password = await bcrypt.hash(doc.password, salt);
    }
    doc.addresses = attachAddressesHelper(doc.addresses || []);
    doc.wishlist = Array.isArray(doc.wishlist) ? doc.wishlist.map((id) => String(id?._id || id)) : [];
    doc.updatedAt = new Date();
    const idx = users.findIndex((u) => u._id === doc._id);
    if (idx >= 0) {
      users[idx] = doc;
    } else {
      users.push(doc);
    }
    return doc;
  };

  doc.deleteOne = async function () {
    users = users.filter((u) => u._id !== doc._id);
    return { acknowledged: true, deletedCount: 1 };
  };

  doc.populate = async function (field) {
    if (field === "cart.product") {
      const populatedCart = (doc.cart || []).map((item) => {
        const prodId = item.product?._id ? String(item.product._id) : String(item.product);
        const found = products.find((p) => p._id === prodId);
        return {
          product: found ? stripDocMethods(found) : null,
          quantity: item.quantity,
        };
      });
      return { ...doc, cart: populatedCart };
    }
    if (field === "wishlist") {
      const populatedWishlist = (doc.wishlist || [])
        .map((prodId) => products.find((p) => p._id === String(prodId?._id || prodId)))
        .filter(Boolean)
        .map(stripDocMethods);
      return { ...doc, wishlist: populatedWishlist };
    }
    return doc;
  };

  return doc;
}

function createProductDocument(raw) {
  const doc = {
    _id: raw._id ? String(raw._id) : generateId(),
    name: raw.name || "",
    description: raw.description || "",
    price: Number(raw.price) || 0,
    compareAtPrice: raw.compareAtPrice ? Number(raw.compareAtPrice) : undefined,
    category: raw.category || "General",
    brand: raw.brand || "",
    image: raw.image || "",
    images: Array.isArray(raw.images) ? [...raw.images] : [],
    stock: Number(raw.stock) || 0,
    sku: raw.sku || `SKU-${Math.floor(Math.random() * 10000)}`,
    isFeatured: Boolean(raw.isFeatured),
    isActive: raw.isActive !== undefined ? Boolean(raw.isActive) : true,
    rating: Number(raw.rating) || 0,
    numReviews: Number(raw.numReviews) || 0,
    reviews: Array.isArray(raw.reviews) ? [...raw.reviews] : [],
    createdAt: raw.createdAt ? new Date(raw.createdAt) : new Date(),
    updatedAt: raw.updatedAt ? new Date(raw.updatedAt) : new Date(),
  };

  doc.toObject = function () {
    return stripDocMethods(this);
  };

  doc.save = async function () {
    doc.updatedAt = new Date();
    const idx = products.findIndex((p) => p._id === doc._id);
    if (idx >= 0) {
      products[idx] = doc;
    } else {
      products.push(doc);
    }
    return doc;
  };

  doc.deleteOne = async function () {
    products = products.filter((p) => p._id !== doc._id);
    return { acknowledged: true, deletedCount: 1 };
  };

  return doc;
}

function createOrderDocument(raw) {
  const doc = {
    _id: raw._id ? String(raw._id) : generateId(),
    user: raw.user?._id ? String(raw.user._id) : String(raw.user),
    items: Array.isArray(raw.items) ? [...raw.items] : [],
    shippingAddress: raw.shippingAddress || {},
    paymentMethod: raw.paymentMethod || "cod",
    itemsPrice: Number(raw.itemsPrice) || 0,
    shippingPrice: Number(raw.shippingPrice) || 0,
    taxPrice: Number(raw.taxPrice) || 0,
    totalPrice: Number(raw.totalPrice) || 0,
    isPaid: Boolean(raw.isPaid),
    paidAt: raw.paidAt ? new Date(raw.paidAt) : undefined,
    status: raw.status || "pending",
    trackingNumber: raw.trackingNumber || "",
    carrier: raw.carrier || "",
    notes: raw.notes || "",
    confirmedAt: raw.confirmedAt ? new Date(raw.confirmedAt) : undefined,
    processingAt: raw.processingAt ? new Date(raw.processingAt) : undefined,
    shippedAt: raw.shippedAt ? new Date(raw.shippedAt) : undefined,
    deliveredAt: raw.deliveredAt ? new Date(raw.deliveredAt) : undefined,
    statusHistory: Array.isArray(raw.statusHistory) ? [...raw.statusHistory] : [],
    createdAt: raw.createdAt ? new Date(raw.createdAt) : new Date(),
    updatedAt: raw.updatedAt ? new Date(raw.updatedAt) : new Date(),
  };

  doc.toObject = function () {
    return stripDocMethods(this);
  };

  doc.save = async function () {
    doc.updatedAt = new Date();
    const idx = orders.findIndex((o) => o._id === doc._id);
    if (idx >= 0) {
      orders[idx] = doc;
    } else {
      orders.push(doc);
    }
    return doc;
  };

  return doc;
}

function createCategoryDocument(raw) {
  const name = (raw.name || "").trim();
  const doc = {
    _id: raw._id ? String(raw._id) : generateId(),
    name,
    slug: raw.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    description: raw.description || "",
    image: raw.image || "",
    featured: Boolean(raw.featured),
    sortOrder: Number(raw.sortOrder) || 0,
    createdAt: raw.createdAt ? new Date(raw.createdAt) : new Date(),
    updatedAt: raw.updatedAt ? new Date(raw.updatedAt) : new Date(),
  };

  doc.toObject = function () {
    return stripDocMethods(this);
  };

  doc.save = async function () {
    if (!doc.slug && doc.name) {
      doc.slug = doc.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    }
    doc.updatedAt = new Date();
    const idx = categories.findIndex((c) => c._id === doc._id);
    if (idx >= 0) {
      categories[idx] = doc;
    } else {
      categories.push(doc);
    }
    return doc;
  };

  doc.deleteOne = async function () {
    categories = categories.filter((c) => c._id !== doc._id);
    return { acknowledged: true, deletedCount: 1 };
  };

  return doc;
}

function createSettingDocument(raw = {}) {
  const doc = {
    _id: raw._id ? String(raw._id) : "66d8e0000000000000000501",
    storeName: raw.storeName || "Vishal Jewellery Store",
    tagline: raw.tagline || "Haute Joaillerie & Certified Solitaires",
    contactEmail: raw.contactEmail || "contact@vishaljewellery.com",
    contactPhone: raw.contactPhone || "+91 98765 43210",
    currency: raw.currency || "USD",
    currencySymbol: raw.currencySymbol || "$",
    lowStockThreshold: raw.lowStockThreshold !== undefined ? Number(raw.lowStockThreshold) : 5,
    freeShippingThreshold: raw.freeShippingThreshold !== undefined ? Number(raw.freeShippingThreshold) : 500,
    storeAddress: raw.storeAddress || "104 Heritage Jewellers Boulevard, Zaveri Bazaar, Mumbai 400002, India",
    aboutStory:
      raw.aboutStory ||
      "Dedicated to handcrafted timeless bridal jewelry, solitaire diamonds, and precious gemstone heirlooms.",
    createdAt: raw.createdAt ? new Date(raw.createdAt) : new Date(),
    updatedAt: raw.updatedAt ? new Date(raw.updatedAt) : new Date(),
  };

  doc.save = async function () {
    doc.updatedAt = new Date();
    settingsDoc = doc;
    return doc;
  };

  return doc;
}

// Initialize seed data
export async function initMockStore() {
  if (users.length > 0) return;

  const adminHash = await bcrypt.hash("vishal123", 10);
  const userHash = await bcrypt.hash("user1234", 10);

  const adminUser = createUserDocument({
    _id: "66d8e0000000000000000001",
    name: "Vishal Kumar",
    email: "vishalcse340@gmail.com",
    password: adminHash,
    role: "admin",
  });

  const demoUser = createUserDocument({
    _id: "66d8e0000000000000000002",
    name: "Demo Shopper",
    email: "user@example.com",
    password: userHash,
    role: "user",
    phone: "+1 555-0199",
    address: {
      fullName: "Demo Shopper",
      line1: "123 Orchard Lane",
      city: "Springfield",
      state: "IL",
      postalCode: "62701",
      country: "USA",
      phone: "+1 555-0199",
    },
  });

  users = [adminUser, demoUser];
  products = JEWELLERY_PRODUCTS.map((p, idx) =>
    createProductDocument({
      ...p,
      createdAt: new Date(Date.now() - (JEWELLERY_PRODUCTS.length - idx) * 24 * 60 * 60 * 1000),
      updatedAt: new Date(Date.now() - (JEWELLERY_PRODUCTS.length - idx) * 24 * 60 * 60 * 1000),
    })
  );
  categories = DEFAULT_CATEGORIES.map(createCategoryDocument);
  settingsDoc = createSettingDocument();

  orders = [
    createOrderDocument({
      _id: "66d8e0000000000000000301",
      user: demoUser._id,
      items: [
        {
          product: products[0]._id,
          name: products[0].name,
          image: products[0].image,
          sku: products[0].sku,
          price: products[0].price,
          quantity: 1,
        },
      ],
      shippingAddress: demoUser.address,
      paymentMethod: "cod",
      itemsPrice: products[0].price,
      shippingPrice: 0,
      taxPrice: Number((products[0].price * 0.08).toFixed(2)),
      totalPrice: Number((products[0].price * 1.08).toFixed(2)),
      isPaid: true,
      paidAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      status: "delivered",
      deliveredAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
      createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    }),
  ];
}

// Chainable query helper matching Mongoose query chains
function createQueryChain(execFn) {
  let sortOption = null;
  let skipNum = 0;
  let limitNum = 0;
  let selectFields = null;
  let populateField = null;
  let useLean = false;

  const chain = {
    sort(opt) {
      sortOption = opt;
      return chain;
    },
    skip(n) {
      skipNum = n;
      return chain;
    },
    limit(n) {
      limitNum = n;
      return chain;
    },
    select(fields) {
      selectFields = fields;
      return chain;
    },
    populate(field, subFields) {
      populateField = { field, subFields };
      return chain;
    },
    lean() {
      useLean = true;
      return chain;
    },
    then(onFulfilled, onRejected) {
      return Promise.resolve()
        .then(() =>
          execFn({
            sort: sortOption,
            skip: skipNum,
            limit: limitNum,
            select: selectFields,
            populate: populateField,
            lean: useLean,
          })
        )
        .then(onFulfilled, onRejected);
    },
    catch(onRejected) {
      return chain.then(null, onRejected);
    },
  };

  return chain;
}

// Shared product filter helper
function filterProductsList(filter = {}) {
  let list = [...products];

  if (filter.isActive !== undefined) {
    list = list.filter((p) => p.isActive === filter.isActive);
  }
  if (filter.category) {
    list = list.filter((p) => p.category.toLowerCase() === String(filter.category).toLowerCase());
  }
  if (Array.isArray(filter.$or)) {
    list = list.filter((p) =>
      filter.$or.some((cond) => {
        const [field, spec] = Object.entries(cond)[0] || [];
        if (!field || !spec?.$regex) return false;
        const regex = new RegExp(spec.$regex, spec.$options || "");
        return regex.test(String(p[field] || ""));
      })
    );
  }
  if (filter.$text?.$search) {
    const term = filter.$text.$search.toLowerCase();
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(term) ||
        p.description.toLowerCase().includes(term) ||
        p.category.toLowerCase().includes(term)
    );
  }
  if (filter.price?.$gte !== undefined) {
    list = list.filter((p) => p.price >= filter.price.$gte);
  }
  if (filter.price?.$lte !== undefined) {
    list = list.filter((p) => p.price <= filter.price.$lte);
  }
  if (filter.stock?.$gt !== undefined) {
    list = list.filter((p) => p.stock > filter.stock.$gt);
  }
  if (filter.stock?.$lte !== undefined) {
    list = list.filter((p) => p.stock <= filter.stock.$lte);
  }
  if (filter.isFeatured !== undefined) {
    list = list.filter((p) => p.isFeatured === filter.isFeatured);
  }
  if (filter.name?.$in) {
    const names = new Set(filter.name.$in);
    list = list.filter((p) => names.has(p.name));
  }

  return list;
}

function filterOrdersList(filter = {}) {
  let list = [...orders];
  if (filter.user) {
    const userId = filter.user?._id ? String(filter.user._id) : String(filter.user);
    list = list.filter((o) => o.user === userId);
  }
  if (filter.status) {
    if (typeof filter.status === "string") {
      list = list.filter((o) => o.status === filter.status);
    } else if (filter.status.$ne !== undefined) {
      list = list.filter((o) => o.status !== filter.status.$ne);
    }
  }
  if (filter.isPaid !== undefined) {
    list = list.filter((o) => Boolean(o.isPaid) === Boolean(filter.isPaid));
  }
  if (filter.createdAt?.$gte) {
    const gte = new Date(filter.createdAt.$gte);
    list = list.filter((o) => new Date(o.createdAt) >= gte);
  }
  if (filter.createdAt?.$lte) {
    const lte = new Date(filter.createdAt.$lte);
    list = list.filter((o) => new Date(o.createdAt) <= lte);
  }
  return list;
}

// Mock User repository
export const MockUser = {
  async findOne(query = {}) {
    await initMockStore();
    if (query.email) {
      const email = String(query.email).toLowerCase().trim();
      return users.find((u) => u.email === email) || null;
    }
    return users[0] || null;
  },

  findById(id) {
    const userId = id?._id ? String(id._id) : String(id);
    return createQueryChain(async ({ select, populate, lean }) => {
      await initMockStore();
      const user = users.find((u) => u._id === userId);
      if (!user) return null;

      let result = user;
      if (populate?.field === "cart.product" || populate === "cart.product") {
        result = await user.populate("cart.product");
      } else if (populate?.field === "wishlist" || populate === "wishlist") {
        result = await user.populate("wishlist");
      }

      if (select || lean) {
        const base = lean ? stripDocMethods(result) : { ...result };
        return applySelect(base, select);
      }
      return result;
    });
  },

  async create(data) {
    await initMockStore();
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(data.password, salt);
    const doc = createUserDocument({
      ...data,
      password: hashedPassword,
    });
    users.push(doc);
    return doc;
  },

  async countDocuments(query = {}) {
    await initMockStore();
    let list = users;
    if (query.role) list = list.filter((u) => u.role === query.role);
    return list.length;
  },

  find(query = {}) {
    return createQueryChain(async ({ sort, limit, select, lean }) => {
      await initMockStore();
      let list = [...users];
      if (query.role) {
        list = list.filter((u) => u.role === query.role);
      }
      if (sort?.createdAt === -1) {
        list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      } else if (sort?.createdAt === 1) {
        list.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      }
      if (limit && limit > 0) {
        list = list.slice(0, limit);
      }
      if (select || lean) {
        return list.map((u) => applySelect(stripDocMethods(u), select));
      }
      return list;
    });
  },

  async deleteMany() {
    users = [];
    return { acknowledged: true };
  },
};

// Mock Product repository
export const MockProduct = {
  find(filter = {}) {
    return createQueryChain(async ({ sort, skip, limit, select, lean }) => {
      await initMockStore();
      let list = filterProductsList(filter);

      if (sort) {
        if (sort.price === 1) list.sort((a, b) => a.price - b.price);
        else if (sort.price === -1) list.sort((a, b) => b.price - a.price);
        else if (sort.rating === -1) list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
        else if (sort.stock === 1) list.sort((a, b) => a.stock - b.stock);
        else if (sort.stock === -1) list.sort((a, b) => b.stock - a.stock);
        else if (sort.name === 1) list.sort((a, b) => a.name.localeCompare(b.name));
        else if (sort.name === -1) list.sort((a, b) => b.name.localeCompare(a.name));
        else if (sort.createdAt === -1) list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      }

      if (skip) list = list.slice(skip);
      if (limit && limit > 0) list = list.slice(0, limit);

      if (select || lean) {
        return list.map((p) => applySelect(stripDocMethods(p), select));
      }
      return list;
    });
  },

  async countDocuments(filter = {}) {
    await initMockStore();
    return filterProductsList(filter).length;
  },

  async findById(id) {
    await initMockStore();
    const prodId = id?._id ? String(id._id) : String(id);
    return products.find((p) => p._id === prodId) || null;
  },

  async distinct(field, filter = {}) {
    await initMockStore();
    const list = filterProductsList(filter);
    return [...new Set(list.map((p) => p[field]).filter(Boolean))];
  },

  async create(data) {
    await initMockStore();
    const doc = createProductDocument(data);
    products.push(doc);
    return doc;
  },

  async insertMany(items = []) {
    await initMockStore();
    const created = items.map((item) => {
      const doc = createProductDocument(item);
      products.push(doc);
      return doc;
    });
    return created;
  },

  async findOneAndUpdate(filter = {}, data = {}, options = {}) {
    await initMockStore();
    const prodId = filter._id?._id ? String(filter._id._id) : String(filter._id);
    const prod = products.find((p) => p._id === prodId);
    if (!prod) return null;
    if (filter.stock?.$gte !== undefined && prod.stock < filter.stock.$gte) {
      return null;
    }
    return this.findByIdAndUpdate(prod._id, data, options);
  },

  async findByIdAndUpdate(id, data, options = {}) {
    await initMockStore();
    const prodId = id?._id ? String(id._id) : String(id);
    const prod = products.find((p) => p._id === prodId);
    if (!prod) return null;

    if (data.$inc?.stock !== undefined) {
      prod.stock = Math.max(0, prod.stock + Number(data.$inc.stock));
    }
    Object.keys(data).forEach((key) => {
      if (key !== "$inc" && key !== "_id") {
        prod[key] = data[key];
      }
    });
    prod.updatedAt = new Date();
    return prod;
  },

  async updateMany(filter = {}, update = {}) {
    await initMockStore();
    const matches = filterProductsList(filter);
    for (const prod of matches) {
      Object.assign(prod, update);
      prod.updatedAt = new Date();
    }
    return { modifiedCount: matches.length };
  },

  async findByIdAndDelete(id) {
    await initMockStore();
    const prodId = id?._id ? String(id._id) : String(id);
    const prod = products.find((p) => p._id === prodId);
    if (!prod) return null;
    products = products.filter((p) => p._id !== prodId);
    return prod;
  },

  async deleteMany(filter = {}) {
    await initMockStore();
    if (Object.keys(filter).length === 0) {
      const count = products.length;
      products = [];
      return { deletedCount: count };
    }
    const matches = new Set(filterProductsList(filter).map((p) => p._id));
    products = products.filter((p) => !matches.has(p._id));
    return { deletedCount: matches.size };
  },

  async aggregate(pipeline = []) {
    await initMockStore();
    if (!pipeline.length) return [];

    // Group by category
    if (pipeline[0]?.$group?._id === "$category") {
      const catMap = new Map();
      for (const p of products) {
        const entry = catMap.get(p.category) || { _id: p.category, count: 0, totalStock: 0, priceSum: 0 };
        entry.count += 1;
        entry.totalStock += Number(p.stock) || 0;
        entry.priceSum += Number(p.price) || 0;
        catMap.set(p.category, entry);
      }
      return Array.from(catMap.values())
        .map((e) => ({
          _id: e._id,
          count: e.count,
          totalStock: e.totalStock,
          avgPrice: e.count > 0 ? e.priceSum / e.count : 0,
        }))
        .sort((a, b) => b.count - a.count);
    }

    // Inventory valuation
    if (pipeline[0]?.$group?._id === null && pipeline[0]?.$group?.totalUnits) {
      let totalUnits = 0;
      let totalValue = 0;
      for (const p of products) {
        const stock = Number(p.stock) || 0;
        totalUnits += stock;
        totalValue += (Number(p.price) || 0) * stock;
      }
      return [{ _id: null, totalUnits, totalValue: Number(totalValue.toFixed(2)) }];
    }

    return [];
  },
};

// Mock Order repository
export const MockOrder = {
  async create(data) {
    await initMockStore();
    const doc = createOrderDocument(data);
    orders.unshift(doc);
    return doc;
  },

  find(filter = {}) {
    return createQueryChain(async ({ sort, limit, populate }) => {
      await initMockStore();
      let list = filterOrdersList(filter);

      if (sort?.createdAt === -1) {
        list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      } else if (sort?.createdAt === 1) {
        list.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      } else if (sort?.totalPrice === -1) {
        list.sort((a, b) => (b.totalPrice || 0) - (a.totalPrice || 0));
      } else if (sort?.totalPrice === 1) {
        list.sort((a, b) => (a.totalPrice || 0) - (b.totalPrice || 0));
      }

      if (limit && limit > 0) {
        list = list.slice(0, limit);
      }

      if (populate?.field === "user" || populate === "user") {
        return list.map((order) => {
          const u = users.find((usr) => usr._id === order.user);
          return {
            ...order,
            user: u
              ? { _id: u._id, name: u.name, email: u.email, phone: u.phone || "" }
              : { _id: order.user, name: "User", email: "", phone: "" },
          };
        });
      }

      return list;
    });
  },

  findById(id) {
    const orderId = id?._id ? String(id._id) : String(id);
    return createQueryChain(async ({ populate }) => {
      await initMockStore();
      const order = orders.find((o) => o._id === orderId);
      if (!order) return null;

      if (populate?.field === "user" || populate === "user") {
        const u = users.find((usr) => usr._id === order.user);
        return {
          ...order,
          user: u
            ? { _id: u._id, name: u.name, email: u.email, phone: u.phone || "" }
            : { _id: order.user, name: "User", email: "", phone: "" },
        };
      }
      return order;
    });
  },

  async countDocuments(filter = {}) {
    await initMockStore();
    return filterOrdersList(filter).length;
  },

  async deleteMany() {
    orders = [];
    return { acknowledged: true };
  },

  async aggregate(pipeline = []) {
    await initMockStore();
    if (!pipeline.length) return [];

    const matchStage = pipeline.find((s) => s.$match)?.$match;
    const matched = matchStage ? filterOrdersList(matchStage) : [...orders];

    // Total / pending revenue
    if (pipeline.some((s) => s.$group?.total?.$sum === "$totalPrice" && s.$group?._id === null)) {
      const sum = matched.reduce((acc, o) => acc + (Number(o.totalPrice) || 0), 0);
      return [{ _id: null, total: Number(sum.toFixed(2)) }];
    }

    // Status breakdown
    if (pipeline.some((s) => s.$group?._id === "$status")) {
      const map = new Map();
      for (const o of matched) {
        const entry = map.get(o.status) || { _id: o.status, count: 0, totalAmount: 0 };
        entry.count += 1;
        entry.totalAmount += Number(o.totalPrice) || 0;
        map.set(o.status, entry);
      }
      return Array.from(map.values());
    }

    // Best sellers ($unwind: "$items")
    if (pipeline.some((s) => s.$unwind === "$items")) {
      const itemMap = new Map();
      for (const o of matched) {
        for (const item of o.items || []) {
          const key = String(item.product?._id || item.product || item.name);
          const qty = Number(item.quantity ?? item.qty) || 1;
          const price = Number(item.price) || 0;
          const entry = itemMap.get(key) || {
            _id: item.product,
            name: item.name,
            image: item.image,
            price,
            unitsSold: 0,
            revenue: 0,
          };
          entry.unitsSold += qty;
          entry.revenue += price * qty;
          itemMap.set(key, entry);
        }
      }
      return Array.from(itemMap.values())
        .sort((a, b) => b.unitsSold - a.unitsSold)
        .slice(0, 5);
    }

    // Sales by day
    if (pipeline.some((s) => s.$group?._id?.$dateToString)) {
      const dayMap = new Map();
      for (const o of matched) {
        const dateStr = new Date(o.createdAt).toISOString().split("T")[0];
        const current = dayMap.get(dateStr) || { total: 0, count: 0 };
        current.total += Number(o.totalPrice) || 0;
        current.count += 1;
        dayMap.set(dateStr, current);
      }
      return Array.from(dayMap.entries())
        .map(([date, data]) => ({
          _id: date,
          total: Number(data.total.toFixed(2)),
          count: data.count,
        }))
        .sort((a, b) => a._id.localeCompare(b._id));
    }

    // Per-user order stats
    if (pipeline.some((s) => s.$group?._id === "$user")) {
      const userMap = new Map();
      for (const o of matched) {
        const key = String(o.user);
        const entry = userMap.get(key) || { _id: key, orderCount: 0, totalSpent: 0, lastOrderDate: null };
        entry.orderCount += 1;
        entry.totalSpent += Number(o.totalPrice) || 0;
        if (!entry.lastOrderDate || new Date(o.createdAt) > new Date(entry.lastOrderDate)) {
          entry.lastOrderDate = o.createdAt;
        }
        userMap.set(key, entry);
      }
      return Array.from(userMap.values());
    }

    return [];
  },
};

// Mock Category repository
export const MockCategory = {
  async seedDefaultsIfEmpty() {
    await initMockStore();
    if (categories.length === 0) {
      categories = DEFAULT_CATEGORIES.map(createCategoryDocument);
    }
  },

  find() {
    return createQueryChain(async ({ sort }) => {
      await initMockStore();
      const list = [...categories];
      if (sort) {
        list.sort((a, b) => {
          if (sort.sortOrder !== undefined && a.sortOrder !== b.sortOrder) {
            return (a.sortOrder - b.sortOrder) * sort.sortOrder;
          }
          if (sort.name !== undefined) {
            return a.name.localeCompare(b.name) * sort.name;
          }
          return 0;
        });
      }
      return list;
    });
  },

  async findOne(query = {}) {
    await initMockStore();
    if (query.name) {
      const target = String(query.name).toLowerCase().trim();
      return categories.find((c) => c.name.toLowerCase() === target) || null;
    }
    return categories[0] || null;
  },

  async findById(id) {
    await initMockStore();
    const catId = id?._id ? String(id._id) : String(id);
    return categories.find((c) => c._id === catId) || null;
  },

  async create(data) {
    await initMockStore();
    const doc = createCategoryDocument(data);
    categories.push(doc);
    return doc;
  },
};

// Mock Setting repository
export const MockSetting = {
  async findOne() {
    await initMockStore();
    return settingsDoc;
  },

  async getStoreSettings() {
    await initMockStore();
    if (!settingsDoc) {
      settingsDoc = createSettingDocument();
    }
    return settingsDoc;
  },

  async create(data = {}) {
    await initMockStore();
    settingsDoc = createSettingDocument(data);
    return settingsDoc;
  },
};
