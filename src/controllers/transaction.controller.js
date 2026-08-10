const transactionModel = require('../models/transaction.model')
const ledgerModel = require('../models/ledger.model')
const accountModel = require('../models/account.model')
const emailService = require('../services/email.service')
const mongoose = require('mongoose')

/*
  1. Validate Request
  2. Validate Idempotency key
  3. Check account status
  4. Derive sender balance from ledger
  5. Create transaction(PENDING)
  6. Create DEBIT ledger entry
  7. Create Credit ledger entry
  8. Mark Transaction Completed
  9. Commit MONGODB session
  10. Send email notifs
*/ 

async function createTransaction(req, res) {

  /**
   1. Validate Request
   */
  const { fromAccount, toAccount, amount, idempotencyKey } = req.body

  if (!fromAccount || !toAccount || !amount || !idempotencyKey) {
    return res.status(400).json({
      message: "FromAccount, ToAccount, Amount and idempotencyKey are required"
    })
  }

  const fromUserAccount = await accountModel.findOne({
    _id: fromAccount
  })

  const toUserAccount = await accountModel.findOne({
    _id: toAccount
  })

  if (!fromUserAccount || !toUserAccount) {
    return res.status(400).json({
      message: "Invalid fromAccount or toAccount"
    })
  }


  /**
   2. Validate Idempotency Key
   */


  const transactionAlreadyExists = await transactionModel.findOne({
    idempotencyKey: idempotencyKey
  })

  if (transactionAlreadyExists) {
    if (transactionAlreadyExists.status == 'COMPLETED') {
      return res.status(200).json({
        message: "Transaction already processed",
        transaction: transactionAlreadyExists
      })
    }
    if (transactionAlreadyExists.status = 'PENDING') {
      return res.status(200).json({
        message: "Transaction is still processing"
      })
    }
    if (transactionAlreadyExists.status = 'FAILED') {
      return res.status(500).json({
        message: "Transaction has failed, please retry"
      })
    }
    if (transactionAlreadyExists.status = 'REVERSED') {
      return res.status(500).json({
        message: "Your transaction was received please try again"
      })
    }
  }


  /**
   3. Check Account status
   */


  if (fromUserAccount.status != 'ACTIVE' || toUserAccount.status != 'ACTIVE') {
    return res.status(400).json({
      message: "Both fromAccount and toAccount must be ACTIVE to be process transaction"
    })
  }


  /**
   4. Dervice Sender balance from ledger
   */


  const balance = await fromAccountAccount.getBalance()

  if (balance < amount) {
    return res.status(400).json({
      message: `Insuffient balance. Current balance is ${balance}. Requested amount is ${amount}`
    })
  }


  /**
   5. Create Transaction(PEnding)
   */

  let transaction;
  try{
    const session = await mongoose.startSession()
    session.startTransaction()

    const transaction = (await transactionModel.create({
      fromAccount,
      toAccount,
      amount,
      idempotencyKey,
      status: "PENDING"
    }, {session}))[0]

    /**
     6. Create debit entry
    */
    const debitLedgerEntry = await ledgerModel.create({
      account: toAccount,
      amount: amount,
      transaction: transaction._id,
      type: "DEBIT"
    }, {session})

    /**
     7. create credit entry
    */
    const creditLedgerEntry = await ledgerModel.create({
      account: fromAccount,
      amount: amount,
      transaction: transaction._id,
      type: "CREDIT"
    }, {session})

    /**
     8. Mark transaction completed
    */
    await transactionModel.findOneAndUpdate(
      { _id: transaction._id },
      { status: "COMPLETED" },
      { session }
    )

    /**
     9. COmmit mongodb session
    */
    await session.commitTransaction()
    session.endSession()
  } catch(error){

    return res.status(400).json({
      message: "Transaction is Pending due to some issue, please retry after sometime",
    })

  }
  /*
    10) Send email notifs
  */

    await emailService.sendTransactionEmail(req.user.email, req.user.name, amount, toAccount)

    return res.status(201).json({
      message: "Transaction completed successfully",
      transaction: transaction
    })
}

async function createInitialFundsTransaction(req, res) {
    const { toAccount, amount, idempotencyKey } = req.body

    if (!toAccount || !amount || !idempotencyKey) {
        return res.status(400).json({
            message: "toAccount, amount and idempotencyKey are required"
        })
    }

    const toUserAccount = await accountModel.findOne({
        _id: toAccount,
    })

    if (!toUserAccount) {
        return res.status(400).json({
            message: "Invalid toAccount"
        })
    }

    const fromUserAccount = await accountModel.findOne({
        user: req.user._id
    })

    if (!fromUserAccount) {
        return res.status(400).json({
            message: "System user account not found"
        })
    }


    const session = await mongoose.startSession()
    session.startTransaction()

    const transaction = new transactionModel({
        fromAccount: fromUserAccount._id,
        toAccount,
        amount,
        idempotencyKey,
        status: "PENDING"
    })

    const debitLedgerEntry = await ledgerModel.create([ {
        account: fromUserAccount._id,
        amount: amount,
        transaction: transaction._id,
        type: "DEBIT"
    } ], { session })

    const creditLedgerEntry = await ledgerModel.create([ {
        account: toAccount,
        amount: amount,
        transaction: transaction._id,
        type: "CREDIT"
    } ], { session })

    transaction.status = "COMPLETED"
    await transaction.save({ session })

    await session.commitTransaction()
    session.endSession()

    return res.status(201).json({
        message: "Initial funds transaction completed successfully",
        transaction: transaction
    })


}

module.exports = {
  createTransaction,
  createInitialFundsTransaction
};