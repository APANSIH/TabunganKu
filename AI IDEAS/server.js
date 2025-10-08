const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Path to data file
const dataFilePath = path.join(__dirname, 'data', 'users.json');

// Ensure data directory exists
if (!fs.existsSync(path.join(__dirname, 'data'))) {
    fs.mkdirSync(path.join(__dirname, 'data'));
}

// Initialize data file if it doesn't exist
if (!fs.existsSync(dataFilePath)) {
    fs.writeFileSync(dataFilePath, JSON.stringify({}));
}

// Helper function to read user data
function readUserData() {
    try {
        const data = fs.readFileSync(dataFilePath, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.error('Error reading user data:', error);
        return {};
    }
}

// Helper function to write user data
function writeUserData(data) {
    try {
        // Create a backup of the current data
        const backupPath = path.join(__dirname, 'data', 'users_backup.json');
        if (fs.existsSync(dataFilePath)) {
            fs.copyFileSync(dataFilePath, backupPath);
        }
        
        // Write the new data
        fs.writeFileSync(dataFilePath, JSON.stringify(data, null, 2));
        
        // Verify the data was written correctly
        const verifyData = fs.readFileSync(dataFilePath, 'utf8');
        const parsedData = JSON.parse(verifyData);
        
        // Check if the data matches what we intended to write
        if (JSON.stringify(parsedData) !== JSON.stringify(data)) {
            console.error('Data verification failed after writing');
            // Restore from backup if available
            if (fs.existsSync(backupPath)) {
                fs.copyFileSync(backupPath, dataFilePath);
            }
            return false;
        }
        
        return true;
    } catch (error) {
        console.error('Error writing user data:', error);
        return false;
    }
}

// Health check endpoint for Render
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'OK', timestamp: new Date().toISOString() });
});

// API endpoint to receive user data
app.post('/api/user-data', (req, res) => {
    try {
        const userData = req.body;
        
        if (!userData || !userData.accountId) {
            return res.status(400).json({ success: false, message: 'Invalid user data' });
        }
        
        // Read existing data
        const allUsers = readUserData();
        
        // Update user data
        allUsers[userData.accountId] = userData;
        
        // Write updated data
        const success = writeUserData(allUsers);
        
        if (success) {
            console.log('User data saved successfully:', userData.accountId);
            res.json({ success: true, message: 'User data saved successfully' });
        } else {
            res.status(500).json({ success: false, message: 'Failed to save user data' });
        }
    } catch (error) {
        console.error('Error handling user data:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// API endpoint to update user data (new)
app.post('/api/update-user', (req, res) => {
    try {
        const { accountId, username, email, phone, balance, target } = req.body;
        
        if (!accountId || !username) {
            return res.status(400).json({ success: false, message: 'Account ID and username are required' });
        }
        
        // Read existing data
        const allUsers = readUserData();
        
        // Check if user exists
        if (!allUsers[accountId]) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        
        // Update user data
        allUsers[accountId].username = username;
        if (email !== undefined) allUsers[accountId].email = email;
        if (phone !== undefined) allUsers[accountId].phone = phone;
        if (balance !== undefined) allUsers[accountId].balance = balance;
        if (target !== undefined) allUsers[accountId].target = target;
        
        // Write updated data
        const success = writeUserData(allUsers);
        
        if (success) {
            console.log(`User data updated successfully for account: ${accountId}`);
            res.json({ success: true, message: 'User data updated successfully' });
        } else {
            res.status(500).json({ success: false, message: 'Failed to update user data' });
        }
    } catch (error) {
        console.error('Error updating user data:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// API endpoint to get all user data (for admin panel)
app.get('/api/all-users', (req, res) => {
    try {
        const allUsers = readUserData();
        console.log('Sending all users data:', Object.keys(allUsers));
        res.json({ success: true, users: allUsers });
    } catch (error) {
        console.error('Error retrieving user data:', error);
        res.status(500).json({ success: false, message: 'Failed to retrieve user data' });
    }
});

// API endpoint to check for emergency request updates
app.get('/api/check-emergency-updates/:accountId', (req, res) => {
    try {
        const { accountId } = req.params;
        
        if (!accountId) {
            return res.status(400).json({ success: false, message: 'Missing account ID' });
        }
        
        // Read existing data
        const allUsers = readUserData();
        
        // Check if user exists
        if (!allUsers[accountId]) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        
        const user = allUsers[accountId];
        
        // Check for approved emergency requests
        const approvedRequests = user.emergencyRequests ? 
            user.emergencyRequests.filter(req => req.status === 'approved') : [];
        
        // Check for rejected emergency requests
        const rejectedRequests = user.emergencyRequests ? 
            user.emergencyRequests.filter(req => req.status === 'rejected') : [];
        
        res.json({ 
            success: true, 
            hasUpdates: approvedRequests.length > 0 || rejectedRequests.length > 0,
            approvedRequests: approvedRequests,
            rejectedRequests: rejectedRequests
        });
    } catch (error) {
        console.error('Error checking emergency updates:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// API endpoint to check for transfer request updates
app.get('/api/check-transfer-updates/:accountId', (req, res) => {
    try {
        const { accountId } = req.params;
        
        if (!accountId) {
            return res.status(400).json({ success: false, message: 'Missing account ID' });
        }
        
        // Read existing data
        const allUsers = readUserData();
        
        // Check if user exists
        if (!allUsers[accountId]) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        
        const user = allUsers[accountId];
        
        // Check for approved transfer requests
        const approvedRequests = user.transferRequests ? 
            user.transferRequests.filter(req => req.status === 'approved') : [];
            
        // Check for rejected transfer requests
        const rejectedRequests = user.transferRequests ? 
            user.transferRequests.filter(req => req.status === 'rejected') : [];
        
        res.json({ 
            success: true, 
            hasUpdates: approvedRequests.length > 0 || rejectedRequests.length > 0,
            approvedRequests: approvedRequests,
            rejectedRequests: rejectedRequests
        });
    } catch (error) {
        console.error('Error checking transfer updates:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// API endpoint to approve emergency request
app.post('/api/approve-emergency', (req, res) => {
    try {
        const { accountId, requestId } = req.body;
        
        if (!accountId || !requestId) {
            return res.status(400).json({ success: false, message: 'Missing required fields' });
        }
        
        // Read existing data
        const allUsers = readUserData();
        
        // Check if user exists
        if (!allUsers[accountId]) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        
        const user = allUsers[accountId];
        
        // Find the emergency request
        const requestIndex = user.emergencyRequests.findIndex(req => req.id === requestId);
        if (requestIndex === -1) {
            return res.status(404).json({ success: false, message: 'Emergency request not found' });
        }
        
        // Check if request is still pending
        if (user.emergencyRequests[requestIndex].status !== 'pending') {
            return res.status(400).json({ success: false, message: 'Request is no longer pending' });
        }
        
        // Update request status
        user.emergencyRequests[requestIndex].status = 'approved';
        
        // Process the withdrawal
        const amount = user.emergencyRequests[requestIndex].amount;
        
        // Check if user has sufficient balance
        if (user.balance < amount) {
            return res.status(400).json({ success: false, message: 'Insufficient balance' });
        }
        
        user.balance -= amount;
        
        // Add transaction record
        user.transactions.push({
            type: 'withdraw',
            amount: amount,
            description: `Penarikan darurat disetujui: ${user.emergencyRequests[requestIndex].reason}`,
            date: new Date().toISOString()
        });
        
        // Write updated data
        const success = writeUserData(allUsers);
        
        if (success) {
            console.log(`Emergency request ${requestId} for user ${accountId} has been approved`);
            res.json({ success: true, message: 'Emergency request approved successfully' });
        } else {
            res.status(500).json({ success: false, message: 'Failed to approve emergency request' });
        }
    } catch (error) {
        console.error('Error approving emergency request:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// API endpoint to reject emergency request
app.post('/api/reject-emergency', (req, res) => {
    try {
        const { accountId, requestId } = req.body;
        
        if (!accountId || !requestId) {
            return res.status(400).json({ success: false, message: 'Missing required fields' });
        }
        
        // Read existing data
        const allUsers = readUserData();
        
        // Check if user exists
        if (!allUsers[accountId]) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        
        const user = allUsers[accountId];
        
        // Find the emergency request
        const requestIndex = user.emergencyRequests.findIndex(req => req.id === requestId);
        if (requestIndex === -1) {
            return res.status(404).json({ success: false, message: 'Emergency request not found' });
        }
        
        // Check if request is still pending
        if (user.emergencyRequests[requestIndex].status !== 'pending') {
            return res.status(400).json({ success: false, message: 'Request is no longer pending' });
        }
        
        // Update request status
        user.emergencyRequests[requestIndex].status = 'rejected';
        
        // Write updated data
        const success = writeUserData(allUsers);
        
        if (success) {
            console.log(`Emergency request ${requestId} for user ${accountId} has been rejected`);
            res.json({ success: true, message: 'Emergency request rejected successfully' });
        } else {
            res.status(500).json({ success: false, message: 'Failed to reject emergency request' });
        }
    } catch (error) {
        console.error('Error rejecting emergency request:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// API endpoint to approve transfer request
app.post('/api/approve-transfer', (req, res) => {
    try {
        const { accountId, requestId } = req.body;
        
        if (!accountId || !requestId) {
            return res.status(400).json({ success: false, message: 'Missing required fields' });
        }
        
        // Read existing data
        const allUsers = readUserData();
        
        // Check if user exists
        if (!allUsers[accountId]) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        
        const user = allUsers[accountId];
        
        // Find the transfer request
        const requestIndex = user.transferRequests.findIndex(req => req.id === requestId);
        if (requestIndex === -1) {
            return res.status(404).json({ success: false, message: 'Transfer request not found' });
        }
        
        // Check if request is still pending
        if (user.transferRequests[requestIndex].status !== 'pending') {
            return res.status(400).json({ success: false, message: 'Request is no longer pending' });
        }
        
        // Update request status
        user.transferRequests[requestIndex].status = 'approved';
        
        // Process the deposit
        const amount = user.transferRequests[requestIndex].amount;
        const note = user.transferRequests[requestIndex].note;
        
        user.balance += amount;
        
        // Add transaction record
        user.transactions.push({
            type: 'add',
            amount: amount,
            description: note,
            date: new Date().toISOString()
        });
        
        // Write updated data
        const success = writeUserData(allUsers);
        
        if (success) {
            console.log(`Transfer request ${requestId} for user ${accountId} has been approved`);
            res.json({ success: true, message: 'Transfer request approved successfully' });
        } else {
            res.status(500).json({ success: false, message: 'Failed to approve transfer request' });
        }
    } catch (error) {
        console.error('Error approving transfer request:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// API endpoint to reject transfer request
app.post('/api/reject-transfer', (req, res) => {
    try {
        const { accountId, requestId } = req.body;
        
        if (!accountId || !requestId) {
            return res.status(400).json({ success: false, message: 'Missing required fields' });
        }
        
        // Read existing data
        const allUsers = readUserData();
        
        // Check if user exists
        if (!allUsers[accountId]) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        
        const user = allUsers[accountId];
        
        // Find the transfer request
        const requestIndex = user.transferRequests.findIndex(req => req.id === requestId);
        if (requestIndex === -1) {
            return res.status(404).json({ success: false, message: 'Transfer request not found' });
        }
        
        // Check if request is still pending
        if (user.transferRequests[requestIndex].status !== 'pending') {
            return res.status(400).json({ success: false, message: 'Request is no longer pending' });
        }
        
        // Update request status
        user.transferRequests[requestIndex].status = 'rejected';
        
        // Write updated data
        const success = writeUserData(allUsers);
        
        if (success) {
            console.log(`Transfer request ${requestId} for user ${accountId} has been rejected`);
            res.json({ success: true, message: 'Transfer request rejected successfully' });
        } else {
            res.status(500).json({ success: false, message: 'Failed to reject transfer request' });
        }
    } catch (error) {
        console.error('Error rejecting transfer request:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// API endpoint to send notification
app.post('/api/send-notification', (req, res) => {
    try {
        const { accountId, message, type, toAll } = req.body;
        
        if (!message) {
            return res.status(400).json({ success: false, message: 'Message is required' });
        }
        
        const allUsers = readUserData();
        
        if (toAll) {
            // Kirim notifikasi ke semua pengguna
            for (const userId in allUsers) {
                const user = allUsers[userId];
                if (!user.notifications) {
                    user.notifications = [];
                }
                
                user.notifications.push({
                    id: 'NOTIF-' + Math.random().toString(36).substr(2, 9).toUpperCase(),
                    title: 'Notifikasi dari Admin',
                    message: message,
                    type: type || 'info',
                    date: new Date().toISOString(),
                    read: false
                });
            }
        } else if (accountId && allUsers[accountId]) {
            // Kirim notifikasi ke pengguna tertentu
            const user = allUsers[accountId];
            if (!user.notifications) {
                user.notifications = [];
            }
            
            user.notifications.push({
                id: 'NOTIF-' + Math.random().toString(36).substr(2, 9).toUpperCase(),
                title: 'Notifikasi dari Admin',
                message: message,
                type: type || 'info',
                date: new Date().toISOString(),
                read: false
            });
        } else {
            return res.status(400).json({ success: false, message: 'Invalid account ID' });
        }
        
        const success = writeUserData(allUsers);
        
        if (success) {
            res.json({ success: true, message: 'Notification sent successfully' });
        } else {
            res.status(500).json({ success: false, message: 'Failed to send notification' });
        }
    } catch (error) {
        console.error('Error sending notification:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// API endpoint to check for notifications
app.get('/api/check-notifications/:accountId', (req, res) => {
    try {
        const { accountId } = req.params;
        
        if (!accountId) {
            return res.status(400).json({ success: false, message: 'Missing account ID' });
        }
        
        // Read existing data
        const allUsers = readUserData();
        
        // Check if user exists
        if (!allUsers[accountId]) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        
        const user = allUsers[accountId];
        
        // Check for unread notifications
        const unreadNotifications = user.notifications ? 
            user.notifications.filter(notif => !notif.read) : [];
        
        res.json({ 
            success: true, 
            hasNewNotifications: unreadNotifications.length > 0,
            notifications: user.notifications || []
        });
    } catch (error) {
        console.error('Error checking notifications:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// API endpoint to generate recovery code
app.post('/api/generate-recovery-code', (req, res) => {
    try {
        const { accountId } = req.body;
        
        if (!accountId) {
            return res.status(400).json({ success: false, message: 'Account ID is required' });
        }
        
        // Generate kode 5 digit
        const recoveryCode = Math.floor(10000 + Math.random() * 90000).toString();
        
        // Simpan kode pengembalian dengan timestamp
        const recoveryData = {
            accountId,
            code: recoveryCode,
            createdAt: new Date().toISOString(),
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() // Berlaku 24 jam
        };
        
        // Simpan ke file recovery-codes.json
        const recoveryCodesPath = path.join(__dirname, 'data', 'recovery-codes.json');
        let recoveryCodes = {};
        
        if (fs.existsSync(recoveryCodesPath)) {
            recoveryCodes = JSON.parse(fs.readFileSync(recoveryCodesPath, 'utf8'));
        }
        
        recoveryCodes[accountId] = recoveryData;
        fs.writeFileSync(recoveryCodesPath, JSON.stringify(recoveryCodes, null, 2));
        
        res.json({ 
            success: true, 
            message: 'Recovery code generated successfully',
            recoveryCode
        });
    } catch (error) {
        console.error('Error generating recovery code:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// API endpoint to recover account
app.post('/api/recover-account', (req, res) => {
    try {
        const { accountId, recoveryCode } = req.body;
        
        if (!accountId || !recoveryCode) {
            return res.status(400).json({ success: false, message: 'Account ID and recovery code are required' });
        }
        
        // Baca file recovery-codes.json
        const recoveryCodesPath = path.join(__dirname, 'data', 'recovery-codes.json');
        
        if (!fs.existsSync(recoveryCodesPath)) {
            return res.status(404).json({ success: false, message: 'No recovery codes found' });
        }
        
        const recoveryCodes = JSON.parse(fs.readFileSync(recoveryCodesPath, 'utf8'));
        
        // Cek apakah ada kode pengembalian untuk akun ini
        if (!recoveryCodes[accountId]) {
            return res.status(404).json({ success: false, message: 'No recovery code found for this account' });
        }
        
        const recoveryData = recoveryCodes[accountId];
        
        // Cek apakah kode cocok
        if (recoveryData.code !== recoveryCode) {
            return res.status(400).json({ success: false, message: 'Invalid recovery code' });
        }
        
        // Cek apakah kode masih berlaku
        const now = new Date();
        const expiresAt = new Date(recoveryData.expiresAt);
        
        if (now > expiresAt) {
            return res.status(400).json({ success: false, message: 'Recovery code has expired' });
        }
        
        // Ambil data pengguna dari backup
        const allUsers = readUserData();
        
        if (!allUsers[accountId]) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        
        const user = allUsers[accountId];
        
        // Hapus kode pengembalian setelah digunakan
        delete recoveryCodes[accountId];
        fs.writeFileSync(recoveryCodesPath, JSON.stringify(recoveryCodes, null, 2));
        
        res.json({ 
            success: true, 
            message: 'Account recovered successfully',
            userData: user
        });
    } catch (error) {
        console.error('Error recovering account:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// Start server
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});