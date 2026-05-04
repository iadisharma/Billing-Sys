// GST calculation utilities
export const GST_RATES = [0, 5, 12, 18, 28]

/**
 * Calculate GST split based on transaction type
 * @param {number} taxableAmount
 * @param {number} gstRate
 * @param {string} gstType - 'INTRASTATE' | 'INTERSTATE'
 */
export function calculateGST(taxableAmount, gstRate, gstType = 'INTRASTATE') {
    const gstAmount = (taxableAmount * gstRate) / 100
    if (gstType === 'INTERSTATE') {
        return { cgst: 0, sgst: 0, igst: round2(gstAmount) }
    }
    return {
        cgst: round2(gstAmount / 2),
        sgst: round2(gstAmount / 2),
        igst: 0
    }
}

/**
 * Calculate line item values
 */
export function calculateLineItem(qty, rate, discountPct, gstRate, gstType = 'INTRASTATE') {
    const grossAmount = qty * rate
    const discountAmount = (grossAmount * discountPct) / 100
    const taxableAmount = round2(grossAmount - discountAmount)
    const gst = calculateGST(taxableAmount, gstRate, gstType)
    const lineTotal = round2(taxableAmount + gst.cgst + gst.sgst + gst.igst)

    return {
        qty,
        rate,
        discountPct,
        discountAmount: round2(discountAmount),
        taxableAmount,
        gstRate,
        cgst: gst.cgst,
        sgst: gst.sgst,
        igst: gst.igst,
        lineTotal
    }
}

/**
 * Calculate invoice totals from lines
 */
export function calculateInvoiceTotals(lines) {
    const subtotal = round2(lines.reduce((s, l) => s + (l.qty * l.rate), 0))
    const discountAmount = round2(lines.reduce((s, l) => s + l.discountAmount, 0))
    const taxableValue = round2(lines.reduce((s, l) => s + l.taxableAmount, 0))
    const cgst = round2(lines.reduce((s, l) => s + l.cgst, 0))
    const sgst = round2(lines.reduce((s, l) => s + l.sgst, 0))
    const igst = round2(lines.reduce((s, l) => s + l.igst, 0))
    const cess = round2(lines.reduce((s, l) => s + (l.cess || 0), 0))
    const totalBeforeRound = taxableValue + cgst + sgst + igst + cess
    const roundOff = round2(Math.round(totalBeforeRound) - totalBeforeRound)
    const total = totalBeforeRound + roundOff

    return { subtotal, discountAmount, taxableValue, cgst, sgst, igst, cess, roundOff, total: round2(total) }
}

export function round2(val) {
    return Math.round((val || 0) * 100) / 100
}

/**
 * Format currency in Indian style
 */
export function formatCurrency(amount) {
    if (amount == null || isNaN(amount)) return '₹0.00'
    return '₹' + Number(amount).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    })
}

export function formatDate(dateStr) {
    if (!dateStr) return ''
    try {
        return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    } catch { return dateStr }
}

export function todayStr() {
    return new Date().toISOString().slice(0, 10)
}

export function getFY() {
    const now = new Date()
    const year = now.getFullYear()
    const month = now.getMonth() + 1
    const startYear = month >= 4 ? year : year - 1
    return `${startYear}-${startYear + 1}`
}
