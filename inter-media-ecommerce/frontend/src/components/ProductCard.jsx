import React from "react";
import { Link } from "react-router-dom";

const ProductCard = ({ product }) => {
  const {
    _id,
    name = "Product Name",
    price = 0,
    category = "Category",
    image,
    isNew = false,
  } = product;

  // ✅ FIX FINAL: gunakan placeholder LOKAL
  const imageUrl = image
    ? image.startsWith("http")
      ? image
      : image.startsWith("/uploads")
      ? image
      : `/uploads/${image}`
    : "/placeholder.png";

  const formatPrice = (value) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(value);
  };

  return (
    <div className="group relative flex flex-col h-full">
      {/* IMAGE */}
      <div className="relative aspect-square bg-[#F6F6F6] mb-4 overflow-hidden rounded-md cursor-pointer">
        {isNew && (
          <span className="absolute top-3 left-3 bg-white px-2 py-1 text-xs font-bold text-primary shadow-sm z-10">
            Baru
          </span>
        )}

        <Link to={`/product/${_id}`}>
          <img
            src={imageUrl}
            alt={name}
            loading="lazy"
            className="w-full h-full object-contain mix-blend-multiply p-6 transition-transform duration-500 ease-in-out group-hover:scale-105"
            onError={(e) => {
              e.target.src = "/placeholder.png";
            }}
          />
        </Link>

        {/* Actions */}
        <div className="absolute bottom-4 right-4 translate-y-full opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300 ease-out flex flex-col gap-2">
          <button className="bg-white p-3 rounded-full shadow-lg hover:bg-primary hover:text-white transition">
            🛒
          </button>
          <button className="bg-white p-3 rounded-full shadow-lg hover:bg-secondary hover:text-white transition">
            ❤️
          </button>
        </div>
      </div>

      {/* INFO */}
      <div className="flex flex-col flex-grow">
        <h3 className="font-medium text-base text-dark leading-tight group-hover:text-primary transition">
          <Link to={`/product/${_id}`}>{name}</Link>
        </h3>

        <p className="text-gray-500 text-sm mb-2">{category}</p>

        <div className="mt-auto pt-2">
          <span className="font-semibold text-dark text-lg">
            {formatPrice(price)}
          </span>
        </div>
      </div>
    </div>
  );
};

export default ProductCard;
