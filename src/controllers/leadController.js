import Lead from '../models/Lead.js';
import User from '../models/User.js';

export const createLead = async (req, res, next) => {
  try {
    const { name, email, phone, company, status, notes } = req.body;
    const userId = req.userId;

    // Check for duplicate email
    const existingLead = await Lead.findOne({ email, isDeleted: false });
    if (existingLead) {
      return res.status(409).json({ message: 'Lead with this email already exists' });
    }

    const lead = new Lead({
      name,
      email,
      phone,
      company,
      status,
      notes,
      assignedTo: userId,
      createdBy: userId
    });

    await lead.save();

    res.status(201).json({
      message: 'Lead created successfully',
      lead: await lead.populate(['assignedTo', 'createdBy'])
    });
  } catch (error) {
    next(error);
  }
};

export const getLeads = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, status, search, sortBy = 'createdAt' } = req.query;
    const userId = req.userId;
    const userRole = req.userRole;

    // Build filter
    let filter = { isDeleted: false };

    // Sales can only see their own leads
    if (userRole === 'Sales') {
      filter.assignedTo = userId;
    }

    // Filter by status
    if (status) {
      filter.status = status;
    }

    // Search by name or email
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const leads = await Lead.find(filter)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email')
      .sort({ [sortBy]: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Lead.countDocuments(filter);

    res.status(200).json({
      message: 'Leads retrieved successfully',
      data: leads,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    next(error);
  }
};

export const getLeadById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.userId;
    const userRole = req.userRole;

    const lead = await Lead.findOne({
      _id: id,
      isDeleted: false
    }).populate('assignedTo', 'name email').populate('createdBy', 'name email');

    if (!lead) {
      return res.status(404).json({ message: 'Lead not found' });
    }

    // Check access: Sales can only view their own leads
    if (userRole === 'Sales' && lead.assignedTo._id.toString() !== userId) {
      return res.status(403).json({ message: 'You do not have access to this lead' });
    }

    res.status(200).json({
      message: 'Lead retrieved successfully',
      lead
    });
  } catch (error) {
    next(error);
  }
};

export const updateLead = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, email, phone, company, status, notes } = req.body;
    const userId = req.userId;
    const userRole = req.userRole;

    const lead = await Lead.findOne({ _id: id, isDeleted: false });

    if (!lead) {
      return res.status(404).json({ message: 'Lead not found' });
    }

    // Check access: Sales can only update their own leads
    if (userRole === 'Sales' && lead.assignedTo.toString() !== userId) {
      return res.status(403).json({ message: 'You do not have access to this lead' });
    }

    // Check for duplicate email if email is being changed
    if (email && email !== lead.email) {
      const existingLead = await Lead.findOne({ email, isDeleted: false });
      if (existingLead) {
        return res.status(409).json({ message: 'Email already in use' });
      }
    }

    // Update fields
    if (name) lead.name = name;
    if (email) lead.email = email;
    if (phone) lead.phone = phone;
    if (company) lead.company = company;
    if (status) lead.status = status;
    if (notes !== undefined) lead.notes = notes;

    await lead.save();

    res.status(200).json({
      message: 'Lead updated successfully',
      lead: await lead.populate(['assignedTo', 'createdBy'])
    });
  } catch (error) {
    next(error);
  }
};

export const deleteLead = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.userId;
    const userRole = req.userRole;

    const lead = await Lead.findOne({ _id: id, isDeleted: false });

    if (!lead) {
      return res.status(404).json({ message: 'Lead not found' });
    }

    // Only Admin can delete leads, or Sales can delete their own
    if (userRole === 'Sales' && lead.assignedTo.toString() !== userId) {
      return res.status(403).json({ message: 'You do not have access to this lead' });
    }

    // Soft delete
    lead.isDeleted = true;
    await lead.save();

    res.status(200).json({ message: 'Lead deleted successfully' });
  } catch (error) {
    next(error);
  }
};

export const exportLeads = async (req, res, next) => {
  try {
    const userId = req.userId;
    const userRole = req.userRole;

    let filter = { isDeleted: false };

    if (userRole === 'Sales') {
      filter.assignedTo = userId;
    }

    const leads = await Lead.find(filter)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email')
      .lean();

    // Create CSV
    let csv = 'Name,Email,Phone,Company,Status,Notes,Assigned To,Created By,Created At\n';
    leads.forEach(lead => {
      csv += `"${lead.name}","${lead.email}","${lead.phone || ''}","${lead.company || ''}","${lead.status}","${lead.notes || ''}","${lead.assignedTo.name}","${lead.createdBy.name}","${lead.createdAt}"\n`;
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="leads.csv"');
    res.send(csv);
  } catch (error) {
    next(error);
  }
};