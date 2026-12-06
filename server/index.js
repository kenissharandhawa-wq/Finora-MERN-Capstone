require('dotenv').config();

const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');

const app = express();

app.use(cors({
    origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173'
}));

app.use(express.json());



app.get('/', (req, res) => {
    res.send('Finora Backend is running successfully!');
});



const User = mongoose.model('User', new mongoose.Schema({
    name: {
        type: String,
        required: true
    },
    email: {
        type: String,
        unique: true,
        required: true
    },
    password: String
}));


const Transaction = mongoose.model('Transaction', new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },
    title: {
        type: String,
        required: true
    },
    type: {
        type: String,
        enum: ['income', 'expense'],
        required: true
    },
    category: {
        type: String,
        required: true
    },
    amount: {
        type: Number,
        min: 0.01,
        required: true
    },
    date: {
        type: String,
        required: true
    }
}));


const Budget = mongoose.model('Budget', new mongoose.Schema({
    user: mongoose.Schema.Types.ObjectId,
    month: String,
    amount: {
        type: Number,
        min: 0,
        required: true
    }
}).index({
    user: 1,
    month: 1
}, {
    unique: true
}));



const wrap = fn => (req, res, next) => {
    return Promise.resolve(fn(req, res, next)).catch(next);
};



app.post('/api/signup', wrap(async (req, res) => {

    let { name, email, password } = req.body;

    if (
        typeof name !== 'string' ||
        !name.trim() ||
        typeof email !== 'string' ||
        !/^\S+@\S+\.\S+$/.test(email) ||
        typeof password !== 'string' ||
        password.length < 8 ||
        Buffer.byteLength(password) > 72
    ) {
        return res.status(400).json({
            message: 'Enter valid details and a password of 8–72 bytes'
        });
    }

    await User.create({
        name: name.trim(),
        email: email.toLowerCase(),
        password: await bcrypt.hash(password, 12)
    });

    res.status(201).json({
        message: 'Account created'
    });

}));



app.post('/api/login', wrap(async (req, res) => {

    const { email, password } = req.body;

    if (
        typeof email !== 'string' ||
        typeof password !== 'string'
    ) {
        return res.status(400).json({
            message: 'Invalid credentials'
        });
    }

    const u = await User.findOne({
        email: email.toLowerCase()
    });

    if (!u || !await bcrypt.compare(password, u.password)) {
        return res.status(401).json({
            message: 'Invalid credentials'
        });
    }

    res.json({
        token: jwt.sign(
            { id: u.id },
            process.env.JWT_SECRET,
            { expiresIn: '1d' }
        ),
        name: u.name
    });

}));



app.use('/api', (req, res, next) => {

    try {

        req.uid = jwt.verify(
            (req.headers.authorization || '').split(' ')[1],
            process.env.JWT_SECRET
        ).id;

        next();

    } catch {

        res.status(401).json({
            message: 'Please log in'
        });

    }

});


const fields = b => ({
    title: b.title,
    type: b.type,
    category: b.category,
    amount: b.amount,
    date: b.date
});



const valid = b =>
    typeof b.title === 'string' &&
    b.title.trim() &&
    typeof b.category === 'string' &&
    b.category.trim() &&
    ['income', 'expense'].includes(b.type) &&
    Number.isFinite(Number(b.amount)) &&
    Number(b.amount) > 0 &&
    typeof b.date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(b.date) &&
    !isNaN(Date.parse(b.date));



app.get('/api/transactions', wrap(async (req, res) => {

    const transactions = await Transaction.find({
        user: req.uid
    }).sort({
        date: -1
    });

    res.json(transactions);

}));



app.post('/api/transactions', wrap(async (req, res) => {

    if (!valid(req.body)) {
        return res.status(400).json({
            message: 'Invalid transaction'
        });
    }

    const transaction = await Transaction.create({
        ...fields(req.body),
        user: req.uid
    });

    res.status(201).json(transaction);

}));



app.put('/api/transactions/:id', wrap(async (req, res) => {

    if (!valid(req.body)) {
        return res.status(400).json({
            message: 'Invalid transaction'
        });
    }

    const t = await Transaction.findOneAndUpdate(
        {
            _id: req.params.id,
            user: req.uid
        },
        fields(req.body),
        {
            new: true,
            runValidators: true
        }
    );

    res.status(t ? 200 : 404).json(
        t || { message: 'Not found' }
    );

}));



app.delete('/api/transactions/:id', wrap(async (req, res) => {

    const t = await Transaction.findOneAndDelete({
        _id: req.params.id,
        user: req.uid
    });

    res.status(t ? 200 : 404).json({
        message: t ? 'Deleted' : 'Not found'
    });

}));



app.get('/api/budgets', wrap(async (req, res) => {

    const budgets = await Budget.find({
        user: req.uid
    });

    res.json(budgets);

}));



app.put('/api/budgets/:month', wrap(async (req, res) => {

    const amount = Number(req.body.amount);

    if (
        !/^\d{4}-(0[1-9]|1[0-2])$/.test(req.params.month) ||
        !Number.isFinite(amount) ||
        amount < 0
    ) {
        return res.status(400).json({
            message: 'Invalid budget'
        });
    }

    const budget = await Budget.findOneAndUpdate(
        {
            user: req.uid,
            month: req.params.month
        },
        {
            amount
        },
        {
            upsert: true,
            new: true,
            runValidators: true
        }
    );

    res.json(budget);

}));



app.use((err, req, res, next) => {

    res.status(
        err.code === 11000
            ? 409
            : ['ValidationError', 'CastError'].includes(err.name)
                ? 400
                : 500
    ).json({
        message: err.code === 11000
            ? 'Record already exists'
            : ['ValidationError', 'CastError'].includes(err.name)
                ? 'Invalid data'
                : 'Server error'
    });

});



if (!process.env.JWT_SECRET || !process.env.MONGO_URI) {
    throw Error('Configure .env first');
}




mongoose.connect(process.env.MONGO_URI)

    .then(() => {

        app.listen(process.env.PORT || 5000, () => {
            console.log('Finora API ready');
        });

    })

    .catch(e => {

        console.error(e.message);
        process.exit(1);

    });