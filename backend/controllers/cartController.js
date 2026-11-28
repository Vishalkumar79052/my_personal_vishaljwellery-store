import mongoose from "mongoose";
import User from "../models/User.js";
import Product from "../models/Product.js";

const populateCart = (userDoc) => userDoc.populate("cart.product");

// @desc Get current user's cart
// @route GET /api/cart
export const getCart = async (req, res) => {
  const user = await populateCart(User.findById(req.user._id));
  const cleanCart = (user?.cart || []).filter((item) => item && item.product);
  res.json(cleanCart);
};

// @desc Add item to cart (or increase quantity)
// @route POST /api/cart
export const addToCart = async (req, res) => {
  const { productId, quantity = 1 } = req.body;
  const qty = Math.floor(Number(quantity));

  if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
    return res.status(400).json({ message: "Invalid product ID" });
  }
  if (!Number.isFinite(qty) || qty < 1) {
    return res.status(400).json({ message: "Quantity must be at least 1" });
  }

  const product = await Product.findById(productId);
  if (!product || product.isActive === false) {
    return res.status(404).json({ message: "Product not found" });
  }

  const user = await User.findById(req.user._id);
  const existingItem = user.cart.find((item) => item.product.toString() === productId);
  const nextQuantity = (existingItem ? Number(existingItem.quantity) : 0) + qty;

  if (product.stock < nextQuantity) {
    return res.status(400).json({
      message: product.stock <= 0 ? "Product is out of stock" : `Only ${product.stock} unit(s) available in stock`,
    });
  }

  if (existingItem) {
    existingItem.quantity = nextQuantity;
  } else {
    user.cart.push({ product: productId, quantity: qty });
  }

  await user.save();
  const populated = await populateCart(User.findById(req.user._id));
  res.status(201).json((populated.cart || []).filter((item) => item && item.product));
};

// @desc Update quantity of a cart item
// @route PUT /api/cart/:productId
export const updateCartItem = async (req, res) => {
  const qty = Math.floor(Number(req.body.quantity));
  if (!Number.isFinite(qty)) {
    return res.status(400).json({ message: "Quantity must be a valid number" });
  }

  const user = await User.findById(req.user._id);
  const item = user.cart.find((i) => i.product.toString() === req.params.productId);
  if (!item) return res.status(404).json({ message: "Item not in cart" });

  if (qty <= 0) {
    user.cart = user.cart.filter((i) => i.product.toString() !== req.params.productId);
  } else {
    const product = await Product.findById(req.params.productId);
    if (!product || product.isActive === false) {
      return res.status(404).json({ message: "Product not found" });
    }
    if (product.stock < qty) {
      return res.status(400).json({
        message: product.stock <= 0 ? "Product is out of stock" : `Only ${product.stock} unit(s) available in stock`,
      });
    }
    item.quantity = qty;
  }

  await user.save();
  const populated = await populateCart(User.findById(req.user._id));
  res.json((populated.cart || []).filter((item) => item && item.product));
};

// @desc Remove item from cart
// @route DELETE /api/cart/:productId
export const removeCartItem = async (req, res) => {
  const user = await User.findById(req.user._id);
  user.cart = user.cart.filter((i) => i.product.toString() !== req.params.productId);
  await user.save();
  const populated = await populateCart(User.findById(req.user._id));
  res.json((populated.cart || []).filter((item) => item && item.product));
};

// @desc Clear entire cart
// @route DELETE /api/cart
export const clearCart = async (req, res) => {
  const user = await User.findById(req.user._id);
  user.cart = [];
  await user.save();
  res.json([]);
};
