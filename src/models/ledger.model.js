const mongoose = require('mongoose')


const ledgerSchema = new mongoose.Schema({
  account: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "account",
    required: [true, "Ledger must be associated with some account"],
    index: true,
    immutable: true
  },
  amount: {
    type: mongoose.Schema.Types.ObjectId,
    required: [true, "Amount must be required for a ledger"],
    immutable: true
  },
  transaction: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "transaction",
    required: [true, "Ledger must be associated to some transaction"],
    index: true,
    immutable: true
  },
  type: {
    type: String,
    enum: {
      values: ["CREDIT", "DEBIT"],
      message: "Type can either be CREDIT or DEBIT"
    },
    required: [true, "Ledger type is required"],
    immutable: true
  }
})

function preventLedgerModification() {
  throw new Error("Ledger entries are immutable and cannot be modified and deleted");
}

ledgerSchema.pre('findOneandUpdate', preventLedgerModification);
ledgerSchema.pre('updateOne', preventLedgerModification);
ledgerSchema.pre('deleteOne', preventLedgerModification);
ledgerSchema.pre('remove', preventLedgerModification);
ledgerSchema.pre('deleteMany', preventLedgerModification);
ledgerSchema.pre('updateMany', preventLedgerModification);
ledgerSchema.pre('updateMany', preventLedgerModification);
ledgerSchema.pre('findOneandReplace', preventLedgerModification);

const ledgerModel = mongoose.model("ledger", ledgerSchema);

module.exports = ledgerModel;
