import os
import pandas as pd
import qrcode
from flask import Flask, render_template, request, jsonify

app = Flask(__name__)

EXCEL_FILE = 'Unplugged Pulse Hyderabad (Responses).xlsx'
QR_FOLDER = 'QR_Codes'

# Ensure QR folder exists
os.makedirs(QR_FOLDER, exist_ok=True)

def load_data():
    if not os.path.exists(EXCEL_FILE):
        # Create empty dataframe if not exists just to avoid breaking during dev
        df = pd.DataFrame(columns=[
            'Timestamp', 'Name', 'Email Address', 'Number of Passes', 
            'Payment Method', 'Transaction Slip/Receipt', 'Whatsapp Number', 
            'Referral', 'How did you hear about us?', 'Verification Status', 
            'Amount Recieved', 'Unnamed: 11', 'Unnamed: 12'
        ])
        return df
    return pd.read_excel(EXCEL_FILE)

def save_data(df):
    df.to_excel(EXCEL_FILE, index=False)

@app.route('/')
def index():
    df = load_data()
    
    total_passes = 0
    verified = 0
    verified_users = []
    
    for _, row in df.iterrows():
        # Add to total passes correctly
        try:
            num_passes = int(float(row.get('Number of Passes', 1)))
        except:
            num_passes = 1
        total_passes += num_passes
        
        # Count verified items by reading our comma-separated list
        status = str(row.get('Verification Status', '')).strip().lower()
        if status in ('false', 'nan', 'none', ''):
            pass
        elif status == 'true':
            verified += 1
            verified_users.append({'name': str(row.get('Name', '')), 'email': str(row.get('Email Address', '')), 'pass_details': 'Pass 1'})
        else:
            items = [s for s in status.split(',') if s.strip()]
            verified += len(items)
            verified_users.append({'name': str(row.get('Name', '')), 'email': str(row.get('Email Address', '')), 'pass_details': f"{len(items)} Scanned"})
            
    return render_template('index.html', total=total_passes, verified=verified, verified_users=verified_users)

@app.route('/generate', methods=['POST'])
def generate_qrcodes():
    try:
        df = load_data()
        count = 0
        for index, row in df.iterrows():
            email = str(row['Email Address']).strip()
            name = str(row['Name']).strip()
            
            try:
                num_passes = int(float(row.get('Number of Passes', 1)))
            except:
                num_passes = 1
                
            if email and str(email).lower() != 'nan':
                for i in range(1, num_passes + 1):
                    qr_data = f"{email}|{i}"
                    
                    qr = qrcode.QRCode(version=1, box_size=10, border=5)
                    qr.add_data(qr_data)
                    qr.make(fit=True)
                    img = qr.make_image(fill_color="black", back_color="white")
                    
                    # Sanitize filename
                    safe_name = "".join([c for c in f"{name}_{email}" if c.isalpha() or c.isdigit() or c in (' ', '.', '-', '@')]).rstrip()
                    filename = os.path.join(QR_FOLDER, f"{safe_name}_Pass_{i}.png")
                    
                    img.save(filename)
                    count += 1
                
        return jsonify({'success': True, 'message': f'Generated {count} QR codes successfully!'})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/verify', methods=['POST'])
def verify_pass():
    qr_data = request.json.get('qr_data', '').strip()
    if not qr_data:
        return jsonify({'success': False, 'message': 'No QR Data received.'}), 400
        
    try:
        df = load_data()
        
        parts = qr_data.split('|')
        email = parts[0]
        pass_index = parts[1] if len(parts) > 1 else '1'
        
        # Look for the email
        match = df[df['Email Address'].astype(str).str.strip() == email]
        
        if match.empty:
            return jsonify({'success': False, 'message': f'No matching pass found for {email}.'}), 404
            
        index = match.index[0]
        current_status = str(df.at[index, 'Verification Status']).strip()
        
        # Check if already verified
        if current_status.lower() in ('false', 'nan', 'none', ''):
            verified_list = []
        elif current_status.lower() == 'true':
            # Handle old single-pass format properly
            verified_list = ['1']
        else:
            verified_list = [s.strip() for s in current_status.split(',')]
            
        display_name = f"{df.at[index, 'Name']} (Pass {pass_index})"
        
        details = {
            'Email': str(df.at[index, 'Email Address']),
            'Payment Method': str(df.at[index, 'Payment Method']),
            'Total Passes': str(df.at[index, 'Number of Passes'])
        }
            
        if pass_index in verified_list:
            return jsonify({'success': True, 'verified': True, 'already_verified': True, 'name': display_name, 'details': details})
            
        # Verify
        verified_list.append(pass_index)
        df.at[index, 'Verification Status'] = ', '.join(verified_list)
        save_data(df)
        
        return jsonify({'success': True, 'verified': True, 'already_verified': False, 'name': display_name, 'details': details})
        
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

if __name__ == '__main__':
    # Run locally
    app.run(host='0.0.0.0', port=5000, debug=True)
