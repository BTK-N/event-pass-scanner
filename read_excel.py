import pandas as pd

df = pd.read_excel('Unplugged Pulse Hyderabad (Responses).xlsx')
print('Columns:')
print(df.columns.tolist())
print('\nFirst Row:')
print(df.head(1).to_dict(orient='records'))
