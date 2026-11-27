const express = require('express');
const router = express.Router();

const Transaction = require('../models/transaction');
const verifyToken = require('../middleware/authMiddleware');

router.post('/', verifyToken, async (req, res) => {
    try {
        const {
            title,
            amount,
            type,
            category,
            date,
            description
        } = req.body;

        const transaction = await Transaction.create({
            userId: req.user.uid,
            title,
            amount,
            type,
            category,
            date,
            description
        });

        res.status(201).json({
            message: 'Transaction added successfully!',
            transaction
        });

    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
});

router.get('/', verifyToken, async (req, res) => {
    try {
        const transactions = await Transaction.find({
            userId: req.user.uid
        }).sort({ date: -1 });

        res.status(200).json({
            count: transactions.length,
            transactions
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});
//update a transaction

router.put('/:id', verifyToken, async (req, res) => {
    try {
        const allowedFields = [
            'title',
            'amount',
            'type',
            'category',
            'date',
            'description'
        ];

        const updates = {};

        for (const field of allowedFields) {
            if (Object.hasOwn(req.body, field)) {
                updates[field] = req.body[field];
            }
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                message: 'No valid fields provided for update.'
            });
        }

        const transaction = await Transaction.findOneAndUpdate(
            {
                _id: req.params.id,
                userId: req.user.uid
            },
            updates,
            {
                new: true,
                runValidators: true
            }
        );

        if (!transaction) {
            return res.status(404).json({
                message: 'Transaction not found.'
            });
        }

        res.status(200).json({
            message: 'Transaction updated successfully!',
            transaction
        });

    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
});

//delete a transaction

router.delete('/:id', verifyToken, async (req, res) => {
    try {
        const transaction = await Transaction.findOneAndDelete({
            _id: req.params.id,
            userId: req.user.uid
        });

        if (!transaction) {
            return res.status(404).json({
                message: 'Transaction not found.'
            });
        }

        res.status(200).json({
            message: 'Transaction deleted successfully!'
        });

    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
});
module.exports = router;