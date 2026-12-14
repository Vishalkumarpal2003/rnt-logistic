function getDistributorBasePrice(product, distributor) {
  let basePrice = Number(product.wholesalePrice || 0);
  if (distributor && Array.isArray(product.tierPricing) && product.tierPricing.length > 0) {
    const tierMatch = product.tierPricing.find((t) => t.tier === distributor.priceTier);
    if (tierMatch && tierMatch.pricePerBaseUnit > 0) {
      basePrice = Number(tierMatch.pricePerBaseUnit);
    }
  }
  const tierDiscountPct = distributor ? Number(distributor.tierDiscountPercent || 0) : 0;
  return { basePrice, tierDiscountPct };
}

function calculateLinePricing({ product, productUnit, quantity, distributor, warehouseState, distributorState }) {
  const conversionToBase = Number(productUnit?.conversionToBase || 1);
  const qty = Number(quantity || 0);
  const baseQuantity = qty * conversionToBase;

  const { basePrice, tierDiscountPct } = getDistributorBasePrice(product, distributor);

  // If unit has explicit unitWholesalePrice, compute equivalent discount proportionally; else multiply basePrice * conversionToBase
  const rawUnitPrice =
    productUnit?.unitWholesalePrice && productUnit.unitWholesalePrice > 0
      ? Number(productUnit.unitWholesalePrice)
      : Number((basePrice * conversionToBase).toFixed(2));

  const lineGross = Number((rawUnitPrice * qty).toFixed(2));
  const discountAmount = Number(((lineGross * tierDiscountPct) / 100).toFixed(2));
  const taxableAmount = Number((lineGross - discountAmount).toFixed(2));
  const gstRate = Number(product.gstRate ?? 12);
  const totalGst = Number(((taxableAmount * gstRate) / 100).toFixed(2));

  const isInterState =
    Boolean(warehouseState && distributorState) &&
    warehouseState.trim().toLowerCase() !== distributorState.trim().toLowerCase();

  let cgst = 0;
  let sgst = 0;
  let igst = 0;
  if (isInterState) {
    igst = totalGst;
  } else {
    cgst = Number((totalGst / 2).toFixed(2));
    sgst = Number((totalGst - cgst).toFixed(2));
  }

  const totalAmount = Number((taxableAmount + cgst + sgst + igst).toFixed(2));

  return {
    conversionToBase,
    quantity: qty,
    baseQuantity,
    unitPrice: rawUnitPrice,
    lineGross,
    discountPercent: tierDiscountPct,
    discountAmount,
    taxableAmount,
    gstRate,
    cgst,
    sgst,
    igst,
    totalGst,
    totalAmount,
    isInterState,
  };
}

module.exports = { getDistributorBasePrice, calculateLinePricing };
