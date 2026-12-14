const { Ledger, Distributor } = require('../models');

async function addLedgerEntry(
  {
    distributorId,
    entryType,
    referenceType = '',
    referenceId = null,
    referenceNumber = '',
    debit = 0,
    credit = 0,
    description,
    userId = null,
    transactionDate = new Date(),
  },
  session = null
) {
  const distributor = await Distributor.findById(distributorId).session(session);
  if (!distributor) {
    throw new Error('Distributor not found for ledger posting');
  }

  const nextBalance = Number((Number(distributor.outstandingBalance || 0) + Number(debit || 0) - Number(credit || 0)).toFixed(2));
  distributor.outstandingBalance = nextBalance;
  distributor.creditUsed = Math.max(0, nextBalance);
  await distributor.save({ session });

  const payload = {
    distributor: distributorId,
    transactionDate,
    entryType,
    referenceType,
    referenceId,
    referenceNumber,
    debit: Number(debit || 0),
    credit: Number(credit || 0),
    runningBalance: nextBalance,
    description,
    createdBy: userId,
  };

  const created = session ? await Ledger.create([payload], { session }) : await Ledger.create(payload);
  return Array.isArray(created) ? created[0] : created;
}

module.exports = { addLedgerEntry };
